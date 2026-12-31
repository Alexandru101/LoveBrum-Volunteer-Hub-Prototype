import { report_page_error } from "../../core/error_handler.js";
import {
    get_profile, get_user, update_profile, get_roles_by_charity,
    get_applications_for_role, set_application_status, add_role, close_role
} from "../../services/storage.js";
import { setup_fields } from "../../components/fields.js";
import { show_charity_images } from "../../components/charity_images.js";
import save from "../../components/save.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function render_applicant(application, open_conversation) {
    const volunteer = get_user(application.volunteerId);
    const profile = get_profile(volunteer.id);
    const template = document.getElementById("applicant-template");
    const row = template.content.firstElementChild.cloneNode(true);

    row.querySelector("strong").textContent = volunteer.name;
    const email = row.querySelector("a");
    email.textContent = volunteer.email;
    email.href = "mailto:" + volunteer.email;
    row.querySelector(".experience").textContent = profile.skills.join(", ") || "None listed";
    row.querySelector(".dbs").textContent = [profile.dbs, profile.qualifications].filter(Boolean).join(" · ");
    row.querySelector("button").addEventListener("click", () => {
        open_conversation(application.roleId, volunteer.id);
    });

    const decision = row.querySelector(".decision");
    const message = decision.querySelector('[role="status"]');
    function show_status(status) {
        message.textContent = "Application " + status;
        for (const button of decision.querySelectorAll("button")) button.hidden = status !== "pending";
    }

    show_status(application.status);
    for (const button of decision.querySelectorAll("button")) {
        button.addEventListener("click", () => {
            if (save(() => set_application_status(application.id, button.value), message)) {
                show_status(button.value);
            }
        });
    }

    return row;
}

function setup_roles(user_id, open_conversation) {
    const list = document.getElementById("role-list");
    const template = document.getElementById("role-template");
    const dialog = document.getElementById("close-role");
    const message = document.getElementById("role-status");
    const tab = document.querySelector('[aria-controls="roles"]');
    let selected_role;

    dialog.addEventListener("close", () => {
        if (dialog.returnValue !== "close") return;
        if (!save(() => close_role(selected_role.id), message)) return;
        render_roles();
        message.textContent = "Role closed.";
        tab.focus();
    });

    function render_roles() {
        list.replaceChildren();
        for (const role of get_roles_by_charity(user_id).reverse()) {
            const applications = get_applications_for_role(role.id);
            const closed = role.status === "closed";
            if (closed && !applications.some(application => application.status === "pending")) continue;

            const card = template.content.firstElementChild.cloneNode(true);
            card.querySelector("h3").textContent = role.title + (closed ? " (closed)" : "");
            card.querySelector("button").hidden = closed;
            card.querySelector(".focus").textContent = role.cause;
            const location = role.generalOnly ? role.area : role.address || role.area;
            card.querySelector(".location").textContent = role.remote ? "Remote" : location;
            card.querySelector(".time").textContent = role.time;
            card.querySelector(".needed").textContent = role.needed;
            card.querySelector("button").addEventListener("click", () => {
                selected_role = role;
                dialog.querySelector("strong").textContent = role.title;
                dialog.returnValue = "";
                dialog.showModal();
            });

            const applicants = card.querySelector(".applicants");
            card.querySelector("h4 .badge").textContent = applications.length;
            if (!applications.length) {
                applicants.textContent = "No applicants yet. You’ll see contact details here once someone applies.";
                card.querySelector(".guidance").hidden = true;
            }
            for (const application of applications) {
                applicants.append(render_applicant(application, open_conversation));
            }
            list.append(card);
        }
        if (!list.childElementCount) list.textContent = "You have no live roles. Choose Post a new role to get started.";
    }

    render_roles();
    return function role_published() {
        render_roles();
        message.textContent = "Role published.";
        tab.click();
        tab.focus();
    };
}

function setup_post_role(user_id, role_published) {
    const form = document.getElementById("new-role");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const skills = new Set();
    setup_fields(form, skills);
    for (const cause of document.querySelectorAll("#preferences [name=causes]")) {
        fields.cause.add(new Option(cause.value, cause.value));
    }

    function reset_role() {
        form.reset();
        fields.area.value = get_profile(user_id).area || "Central Birmingham";
        fields.window.value = "Flexible";
        fields.time.value = "Flexible";
        fields.roleType.value = "Public-facing";
        fields.address.disabled = false;
        fields.generalOnly.disabled = false;
    }

    reset_role();
    fields.remote.addEventListener("change", () => {
        fields.address.disabled = fields.remote.checked;
        fields.generalOnly.disabled = fields.remote.checked;
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const { skill, ...role } = Object.fromEntries(new FormData(form));
        role.description = role.description.trim();
        role.duties = role.duties.split("\n").map(task => task.trim()).filter(Boolean);
        if (!role.description || !role.duties.length) {
            message.textContent = "Add a role description and at least one responsibility.";
            return;
        }

        role.needed = Number(role.needed);
        role.skills = [...skills];
        role.under18 = fields.under18.checked;
        role.remote = fields.remote.checked;
        role.generalOnly = !role.remote && fields.generalOnly.checked;
        role.address = role.remote || role.generalOnly ? "" : role.address.trim();
        if (!save(() => add_role(user_id, role), message)) return;
        reset_role();
        role_published();
    });
}

function read_image(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
    });
}

function setup_organisation(user) {
    const profile = get_profile(user.id);
    const form = document.getElementById("charity-profile");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const logo = document.getElementById("charity-logo");
    const photo = document.getElementById("charity-photo");
    const heading = document.querySelector(".welcome h1");
    heading.textContent = profile.org;
    setup_fields(form);
    fields.namedItem("name").value = user.name;
    for (const key of ["org", "area", "contact", "mission"]) fields[key].value = profile[key];
    fields.consent.checked = profile.consent;

    function update_description() {
        const visible = fields.consent.checked && (fields.photo.files.length || profile.photo);
        fields.photoDescription.disabled = !visible;
        fields.photoDescription.closest("label").hidden = !visible;
    }

    fields.photoDescription.value = profile.photoDescription || "";
    fields.photo.addEventListener("change", () => {
        fields.photoDescription.value = fields.photo.files.length ? "" : profile.photoDescription || "";
        update_description();
    });
    fields.consent.addEventListener("change", update_description);
    update_description();
    show_charity_images(profile, logo, photo);

    form.addEventListener("input", () => { message.textContent = ""; });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const name = fields.namedItem("name").value.trim();
        const changes = {
            org: fields.org.value.trim(),
            area: fields.area.value,
            contact: fields.contact.value.trim(),
            mission: fields.mission.value.trim(),
            consent: fields.consent.checked
        };

        const uploads = [fields.logo, fields.photo].filter(field => field.files.length);
        if (uploads.length && !changes.consent) {
            message.textContent = "Give permission to display your images or remove the selected files.";
            return;
        }
        if (!fields.photoDescription.disabled) changes.photoDescription = fields.photoDescription.value.trim();

        try {
            form.inert = true;
            for (const field of uploads) {
                const file = field.files[0];
                if (!["image/png", "image/jpeg"].includes(file.type) || !file.size || file.size > 200 * 1024) {
                    message.textContent = "Choose a PNG or JPG up to 200 KB for each image.";
                    return;
                }
                const image = new Image();
                image.src = await read_image(file);
                await image.decode();
                changes[field.name] = image.src;
            }
        } catch (error) {
            report_page_error(FILENAME, setup_organisation.name, "Could not read the charity image", error);
            message.textContent = "Could not read the image. Try another file.";
            return;
        } finally {
            form.inert = false;
        }

        if (!save(() => update_profile(user.id, changes, { name }), message)) return;
        Object.assign(profile, changes);
        heading.textContent = profile.org;
        for (const field of uploads) field.value = "";
        show_charity_images(profile, logo, photo);
        message.textContent = "Charity profile saved.";
    });
}

export function setup_charity(user, open_conversation) {
    document.getElementById("profile").classList.add("organisation");
    document.getElementById("intro").textContent = "Manage your roles, contact applicants and approve volunteer hours.";

    setup_organisation(user);
    const role_published = setup_roles(user.id, open_conversation);
    setup_post_role(user.id, role_published);
}
