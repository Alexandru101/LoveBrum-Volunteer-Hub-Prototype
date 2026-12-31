import throw_page_error, { report_page_error } from "../../core/error_handler.js";
import {
    get_current_user, get_profile, update_profile,
    get_applications_for_volunteer, get_role_with_charity, can_view_role,
    get_hours_for_volunteer, sum_hours, log_hours, local_date
} from "../../services/storage.js";
import { get_postcode, setup_address } from "../../components/address.js";
import { setup_fields } from "../../components/fields.js";
import save from "../../components/save.js";
import { setup_charity } from "./charity.js";
import { setup_activity } from "./activity.js";
import { setup_business } from "./business.js";
import { setup_admin } from "./admin.js";
import { setup_goods } from "../../components/goods.js";
import setup_tabs from "../../components/tabs.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function setup_preferences(user, refresh_applications) {
    const form = document.getElementById("preferences");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const profile = get_profile(user.id);
    const skills = new Set(profile.skills);

    setup_fields(form, skills);
    fields.namedItem("name").value = user.name;
    fields.email.value = user.email;
    for (const key of ["age", "roleCategory", "address", "area", "roleType", "window", "time", "dbs", "employer", "qualifications"]) {
        if (profile[key] != null) fields[key].value = profile[key];
    }
    fields.remote.checked = profile.remote;
    for (const cause of fields.causes) cause.checked = profile.causes?.includes(cause.value);

    const check_address = setup_address(form, text => { message.textContent = text; });
    let saved_address = fields.address.value.trim();

    function show_postcode() {
        const postcode = get_postcode(fields.address.value);
        document.getElementById("postcode").hidden = !postcode;
        fields.address.setCustomValidity(postcode ? "" : "Include a UK postcode, for example B11 2BF.");
    }

    show_postcode();
    fields.address.addEventListener("input", show_postcode);
    form.addEventListener("input", () => { message.textContent = ""; });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const { name, email, ...changes } = Object.fromEntries(data);
        changes.age = Number(changes.age);
        changes.address = changes.address.trim();
        changes.employer = changes.employer.trim();
        changes.qualifications = changes.qualifications.trim();
        changes.remote = fields.remote.checked;
        changes.causes = data.getAll("causes");
        changes.skills = [...skills];

        if (changes.address !== saved_address && !await check_address(changes.address)) return;

        if (!save(() => update_profile(user.id, changes, { name, email }), message)) return;
        saved_address = changes.address;
        if (profile.age !== changes.age) {
            profile.age = changes.age;
            refresh_applications();
        }
        document.getElementById("profile-name").textContent = name.trim();
        message.textContent = "Profile saved.";
    });
}

function show_applications(user_id, picker) {
    const applications = get_applications_for_volunteer(user_id);
    const list = document.getElementById("applications");
    const template = document.getElementById("application-template");
    const profile = get_profile(user_id);
    const roles = new Map();
    let active = 0;

    picker.replaceChildren();
    list.querySelectorAll(".card").forEach(card => card.remove());
    for (const application of applications.reverse()) {
        const role = get_role_with_charity(application.roleId);
        if (!role || !can_view_role(role, profile)) continue;
        roles.set(application.id, role.title);
        const card = template.content.firstElementChild.cloneNode(true);
        const link = card.querySelector("a");
        link.href = "/opportunities.html?role=" + encodeURIComponent(role.id);
        link.textContent = role.title;
        card.querySelector("p").textContent = role.charity.org + (role.status === "closed" ? " · Role closed" : "");
        card.querySelector(".badge").textContent = application.status;
        list.append(card);
        if (application.status !== "declined") active++;
        if (application.status === "accepted") {
            picker.add(new Option(role.title + " — " + role.charity.org, application.id));
        }
    }

    list.hidden = !roles.size;
    document.getElementById("active").textContent = active;
    return roles;
}

function setup_hours(user_id) {
    const form = document.getElementById("log");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    let roles;
    fields.date.max = local_date();

    function refresh_applications() {
        roles = show_applications(user_id, fields.application);
        const disabled = !fields.application.length;
        message.textContent = disabled ? "You can log hours once a charity accepts your application." : "";
        for (const field of fields) field.disabled = disabled;
        render_hours();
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
            const title = roles.get(entry.applicationId) || "Previous role";
            for (const value of [entry.date, title, entry.hours, entry.note]) {
                row.insertCell().textContent = value;
            }
            const badge = document.createElement("span");
            badge.className = "badge " + entry.status;
            badge.textContent = entry.status === "approved" ? "✓  Approved" : "◷  Awaiting charity approval";
            row.insertCell().append(badge);
        }
    }

    refresh_applications();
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
    return refresh_applications;
}

export default function main() {
    const user = get_current_user();
    const show_hours = window.location.hash === "#hours";
    if (!user) return window.location.replace(show_hours ? "/registration.html?next=hours" : "/registration.html");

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
        const refresh_applications = setup_hours(user.id);
        setup_preferences(user, refresh_applications);
    } else if (user.type === "charity") {
        setup_tabs(charity);
        const open_conversation = setup_activity(user);
        setup_charity(user, open_conversation);
        setup_goods(user, document.getElementById("marketplace"));
    } else if (user.type === "business") {
        setup_tabs(business);
        setup_business(user);
        setup_goods(user, document.getElementById("donations"));
    } else if (user.type === "admin") {
        setup_tabs(admin);
        setup_admin();
    } else {
        throw_page_error(FILENAME, main.name, "Unknown account type");
    }

    document.getElementById("profile").hidden = false;

    if (show_hours) {
        const panels = { volunteer: "hours", charity: "activity", business: "team", admin: "overview" };
        const tab = document.querySelector(`[aria-controls="${panels[user.type]}"]`);
        tab.click();
        tab.focus({ preventScroll: true });
    }

    // The browser can't jump to the section while the profile is hidden.
    const preferences = document.querySelector("#volunteering-preferences:target");
    if (preferences && !volunteer.hidden) {
        preferences.querySelector("select").focus({ preventScroll: true });
        preferences.scrollIntoView({ behavior: "instant" });
    }

    if (!charity.hidden && window.location.hash === "#post-role") {
        charity.querySelector('[aria-controls="post-role"]').click();
        document.querySelector('#new-role [name="title"]').focus();
    }

    // A cached page or a second tab may belong to a previous session.
    function check_session(event) {
        if (event.persisted || get_current_user()?.id !== user.id) window.location.reload();
    }

    window.addEventListener("pageshow", check_session);
    window.addEventListener("storage", check_session);
}
