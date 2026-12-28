import {
    get_profile, get_user, update_account, update_profile, get_roles_by_charity,
    get_applications_for_role, set_application_status, add_role, close_role
} from "../../services/storage.js";
import { setup_fields } from "./fields.js";

function save(action, message) {
    try {
        const result = action();
        message.textContent = result.ok ? "" : result.error;
        return result.ok;
    } catch (error) {
        console.error(error);
        message.textContent = "Could not save changes. Check your browser storage settings.";
        return false;
    }
}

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
    row.querySelector(".dbs").textContent = profile.dbs;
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
        const roles = get_roles_by_charity(user_id).filter(role => role.status === "open");
        list.textContent = roles.length ? "" : "You have no live roles. Choose Post a new role to get started.";

        for (const role of roles.reverse()) {
            const card = template.content.firstElementChild.cloneNode(true);
            card.querySelector("h3").textContent = role.title;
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

            const applications = get_applications_for_role(role.id);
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

function setup_organisation(user) {
    const profile = get_profile(user.id);
    const form = document.getElementById("charity-profile");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const logo = document.getElementById("charity-logo");
    const heading = document.querySelector(".welcome h1");
    heading.textContent = profile.org;
    setup_fields(form);
    fields.namedItem("name").value = user.name;
    for (const key of ["org", "area", "contact", "mission"]) fields[key].value = profile[key];
    fields.consent.checked = profile.consent;

    function show_logo() {
        logo.hidden = !profile.logo || !profile.consent;
        if (!logo.hidden) logo.src = profile.logo;
    }

    show_logo();
    form.addEventListener("input", () => { message.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const file = fields.logo.files[0];
        const name = fields.namedItem("name").value.trim();
        const changes = {
            org: fields.org.value.trim(),
            area: fields.area.value,
            contact: fields.contact.value.trim(),
            mission: fields.mission.value.trim(),
            consent: fields.consent.checked
        };

        function save_profile() {
            if (!save(() => update_account(user.id, { name }), message)) return;
            if (!save(() => update_profile(user.id, changes), message)) return;
            Object.assign(profile, changes);
            heading.textContent = profile.org;
            fields.logo.value = "";
            show_logo();
            message.textContent = "Charity profile saved.";
        }

        if (!file) return save_profile();
        if (!changes.consent) {
            message.textContent = "Give permission to display your logo or remove the selected file.";
            return;
        }
        if (!["image/png", "image/jpeg"].includes(file.type) || !file.size || file.size > 200 * 1024) {
            message.textContent = "Choose a PNG or JPG up to 200 KB.";
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            changes.logo = reader.result;
            save_profile();
        };
        reader.onerror = () => { message.textContent = "Could not read the logo. Try another image."; };
        reader.readAsDataURL(file);
    });
}

export function setup_charity(user, open_conversation) {
    document.getElementById("profile").classList.add("organisation");
    document.getElementById("intro").textContent = "Manage your roles, contact applicants and approve volunteer hours.";

    setup_organisation(user);
    const role_published = setup_roles(user.id, open_conversation);
    setup_post_role(user.id, role_published);
}
