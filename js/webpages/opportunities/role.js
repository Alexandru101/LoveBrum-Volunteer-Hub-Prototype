import render_messages from "../../components/messages.js";
import save from "../../components/save.js";
import { apply_to_role, get_applications_for_volunteer, send_message } from "../../services/storage.js";
import setup_sharing from "./sharing.js";

function show_optional_field(id, value) {
    const field = document.getElementById(id);
    field.textContent = value || "";
    field.hidden = !value;
    field.previousElementSibling.hidden = !value;
}

function show_details(role) {
    const logo = document.getElementById("logo");
    logo.hidden = !role.charity.consent || !role.charity.logo;
    if (logo.hidden) logo.removeAttribute("src");
    else logo.src = role.charity.logo;

    document.getElementById("charity").textContent = role.charity.org;
    document.getElementById("role-title").textContent = role.title;
    document.getElementById("mission").textContent = role.charity.mission;
    document.getElementById("cause").textContent = role.cause;
    document.querySelector("#details .location").textContent = role.location;
    document.querySelector("#details .commitment").textContent = role.commitment;
    document.getElementById("needed").textContent = role.needed;

    document.getElementById("description").textContent = role.description;
    const duties = document.getElementById("duties");
    duties.replaceChildren();
    for (const task of role.duties) {
        const item = document.createElement("li");
        item.textContent = task;
        duties.append(item);
    }

    show_optional_field("looking-for", role.lookingFor);
    show_optional_field("benefits", role.inItForYou);
    show_optional_field("role-type", role.roleType);
    document.getElementById("age").textContent = role.under18 === true ? "Suitable for under-18s or work experience" : "18 and over";
    document.getElementById("skills").textContent = role.skills.join(", ") || "No specific skills required";
    document.getElementById("checks").textContent = role.checks || "Ask the charity about any checks before you start.";
}

export function setup_details(user) {
    if (user.type !== "volunteer") {
        const manage = document.getElementById("manage-role");
        const share = user.type === "business" ? setup_sharing() : null;
        return function show_listing(role) {
            show_details(role);
            manage.hidden = role.charityId !== user.id;
            if (share) share(role);
        };
    }

    const user_id = user.id;
    const apply = document.getElementById("apply");
    const application = document.getElementById("application");
    const applications = new Map(get_applications_for_volunteer(user_id).map(item => [item.roleId, item.status]));
    const form = document.getElementById("conversation");
    const message = document.getElementById("message");
    const status = form.querySelector('[role="status"]');
    const contact = document.getElementById("contact");
    const drafts = new Map();
    let role;

    function show_messages() {
        render_messages({ role_id: role.id, volunteer_id: user_id, name: role.charity.org }, user_id);
    }

    apply.addEventListener("click", () => {
        if (!save(() => apply_to_role(role.id, user_id), application)) return;
        applications.set(role.id, "pending");
        apply.hidden = true;
        application.textContent = "The organisation will be in touch shortly to confirm next steps.";
    });

    form.addEventListener("input", () => { status.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!save(() => send_message(role.id, user_id, user_id, message.value), status)) return;
        message.value = "";
        show_messages();
        status.textContent = "Message sent.";
    });

    return function show_role(selected) {
        if (role) drafts.set(role.id, message.value);
        role = selected;
        show_details(role);

        for (const item of document.querySelectorAll("#matches li")) {
            const matched = role.matches[item.dataset.match];
            item.classList.toggle("matched", matched);
            item.setAttribute("aria-label", item.textContent + (matched ? " matched" : " not matched"));
        }

        apply.hidden = applications.has(role.id);
        application.textContent = apply.hidden ? "Application " + applications.get(role.id) + "." : "";

        form.querySelector("label").textContent = "Message " + role.charity.org;
        contact.hidden = !role.charity.contact;
        if (contact.hidden) contact.removeAttribute("href");
        else contact.href = "mailto:" + role.charity.contact;

        message.value = drafts.get(role.id) || "";
        status.textContent = "";
        show_messages();
    };
}
