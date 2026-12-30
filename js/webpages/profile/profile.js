import throw_page_error, { report_page_error } from "../../core/error_handler.js";
import {
    get_current_user, get_profile, update_account, update_profile,
    get_applications_for_volunteer, get_role_with_charity,
    get_hours_for_volunteer, sum_hours, log_hours
} from "../../services/storage.js";
import { setup_fields } from "./fields.js";
import { setup_charity } from "./charity.js";
import { setup_activity } from "./activity.js";
import { setup_business } from "./business.js";
import { setup_admin } from "./admin.js";
import { setup_goods } from "./goods.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function setup_tabs(container) {
    const tabs = container.querySelectorAll(".tabs button");
    for (const tab of tabs) {
        tab.addEventListener("click", () => {
            for (const button of tabs) {
                button.setAttribute("aria-pressed", button === tab);
                document.getElementById(button.getAttribute("aria-controls")).hidden = button !== tab;
            }
        });
    }
}

function setup_preferences(user) {
    const form = document.getElementById("preferences");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const profile = get_profile(user.id);
    const skills = new Set(profile.skills);

    setup_fields(form, skills);
    fields.namedItem("name").value = user.name;
    fields.email.value = user.email;
    for (const key of ["age", "roleCategory", "address", "area", "roleType", "window", "time", "dbs", "employer"]) {
        if (profile[key] != null) fields[key].value = profile[key];
    }
    fields.remote.checked = profile.remote;
    for (const cause of fields.causes) cause.checked = profile.causes?.includes(cause.value);

    function check_address() {
        const valid = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i.test(fields.address.value);
        document.getElementById("postcode").hidden = !valid;
        fields.address.setCustomValidity(valid ? "" : "Include a UK postcode, for example B11 2BF.");
    }

    check_address();
    fields.address.addEventListener("input", check_address);
    form.addEventListener("input", () => { message.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const { name, email, ...changes } = Object.fromEntries(data);
        changes.age = Number(changes.age);
        changes.address = changes.address.trim();
        changes.employer = changes.employer.trim();
        changes.remote = fields.remote.checked;
        changes.causes = data.getAll("causes");
        changes.skills = [...skills];

        try {
            const account = update_account(user.id, { name, email });
            if (!account.ok) {
                message.textContent = account.error;
                return;
            }
            document.getElementById("profile-name").textContent = name.trim();
            const result = update_profile(user.id, changes);
            message.textContent = result.ok ? "Profile saved." : result.error;
        } catch (error) {
            report_page_error(FILENAME, setup_preferences.name, "Could not save the volunteer profile", error);
            message.textContent = "Could not save all changes. Check your browser storage settings.";
        }
    });
}

function setup_hours(user_id) {
    const form = document.getElementById("log");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const applications = get_applications_for_volunteer(user_id);
    const roles = new Map();

    for (const application of applications) {
        const role = get_role_with_charity(application.roleId);
        if (!role) continue;
        roles.set(application.id, role.title);
        if (application.status === "accepted") {
            fields.application.add(new Option(role.title + " — " + role.charity.org, application.id));
        }
    }

    const active = applications.filter(application => application.status !== "declined");
    document.getElementById("active").textContent = active.length;
    if (!fields.application.length) {
        message.textContent = "You can log hours once a charity accepts your application.";
        for (const field of fields) field.disabled = true;
    }

    function render_hours() {
        const entries = get_hours_for_volunteer(user_id);
        document.getElementById("approved").textContent = sum_hours(entries);
        document.getElementById("pending").textContent = sum_hours(entries, "pending");

        const table = document.querySelector("#hours tbody");
        table.replaceChildren();
        if (!entries.length) {
            const cell = table.insertRow().insertCell();
            cell.colSpan = 5;
            cell.textContent = "No hours logged yet.";
        }
        for (const entry of entries) {
            const row = table.insertRow();
            for (const value of [entry.date, roles.get(entry.applicationId), entry.hours, entry.note]) {
                row.insertCell().textContent = value;
            }
            const badge = document.createElement("span");
            badge.className = "badge " + entry.status;
            badge.textContent = entry.status === "approved" ? "✓  Approved" : "◷  Awaiting charity approval";
            row.insertCell().append(badge);
        }
    }

    render_hours();
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const { application, date, hours, note } = fields;
        try {
            const result = log_hours(application.value, date.value, hours.value, note.value);
            if (!result.ok) {
                message.textContent = result.error;
                return;
            }
            form.reset();
            render_hours();
            message.textContent = "Hours submitted for approval.";
        } catch (error) {
            report_page_error(FILENAME, setup_hours.name, "Could not log hours", error);
            message.textContent = "Could not save your hours. Check your browser storage settings.";
        }
    });
}

export default function main() {
    const user = get_current_user();
    if (!user) return window.location.replace("/registration.html");

    const volunteer = document.getElementById("volunteer");
    const charity = document.getElementById("charity");
    const business = document.getElementById("business");
    const admin = document.getElementById("admin");
    volunteer.hidden = user.type !== "volunteer";
    charity.hidden = user.type !== "charity";
    business.hidden = user.type !== "business";
    admin.hidden = user.type !== "admin";

    document.getElementById("profile-name").textContent = user.name;
    if (user.type === "volunteer") {
        setup_tabs(volunteer);
        setup_preferences(user);
        setup_hours(user.id);
    } else if (user.type === "charity") {
        setup_tabs(charity);
        const open_conversation = setup_activity(user);
        setup_charity(user, open_conversation);
        setup_goods(user);
    } else if (user.type === "business") {
        setup_tabs(business);
        setup_business(user);
        setup_goods(user);
    } else if (user.type === "admin") {
        setup_tabs(admin);
        setup_admin();
    } else {
        throw_page_error(FILENAME, main.name, "Unknown account type");
    }

    document.getElementById("profile").hidden = false;

    // The browser can't jump to the section while the profile is hidden.
    const preferences = document.querySelector("#volunteering-preferences:target");
    if (preferences && !volunteer.hidden) {
        preferences.querySelector("select").focus({ preventScroll: true });
        preferences.scrollIntoView({ behavior: "instant" });
    }

    // A cached page or a second tab may belong to a previous session.
    function check_session() {
        if (get_current_user()?.id !== user.id) window.location.reload();
    }

    window.addEventListener("pageshow", check_session);
    window.addEventListener("storage", check_session);
}
