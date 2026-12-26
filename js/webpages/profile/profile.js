import {
    get_current_user, get_profile, update_account, update_profile,
    get_applications_for_volunteer, get_role_with_charity,
    get_hours_for_volunteer, sum_hours, log_hours
} from "../../services/storage.js";

const OPTIONS = {
    area: ["Central Birmingham", "Digbeth", "Edgbaston", "Handsworth", "Ladywood", "Moseley",
        "Nechells", "Selly Oak", "Sutton Coldfield", "Tyseley", "Solihull", "Bromsgrove", "Tamworth"],
    roleType: ["Either", "Public-facing", "Admin / behind the scenes"],
    skill: ["Accounting", "Marketing", "Social media", "Legal", "Photography", "Web development",
        "Mentoring", "Mental health first aid", "Maintenance", "Decorating", "Kitchen and catering",
        "Befriending and support", "Other"],
    window: ["Weekday daytime", "Weekday evenings", "Weekends", "Flexible"],
    time: ["1-2 hours a month", "3-5 hours a month", "1-3 hours a week", "4+ hours a week", "Flexible"],
    dbs: ["No DBS", "Basic DBS", "Enhanced DBS"]
};

function setup_tabs() {
    const tabs = document.querySelectorAll(".tabs button");
    for (const tab of tabs) {
        tab.addEventListener("click", () => {
            for (const button of tabs) {
                button.setAttribute("aria-pressed", button === tab);
                document.getElementById(button.getAttribute("aria-controls")).hidden = button !== tab;
            }
        });
    }
}

function setup_skills(skills) {
    const picker = document.getElementById("skill");
    const list = document.getElementById("skills");

    function render() {
        list.replaceChildren();
        for (const skill of skills) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = skill;
            button.setAttribute("aria-label", "Remove " + skill);
            button.addEventListener("click", () => {
                skills.delete(skill);
                picker.dispatchEvent(new Event("input", { bubbles: true }));
                render();
                picker.focus();
            });
            list.append(button);
        }
        for (const option of picker.options) option.disabled = skills.has(option.value);
    }

    picker.addEventListener("change", () => {
        if (picker.value) skills.add(picker.value);
        picker.value = "";
        render();
    });
    render();
}

function setup_preferences(user) {
    const form = document.getElementById("preferences");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const profile = get_profile(user.id);
    const skills = new Set(profile.skills);

    for (const [name, options] of Object.entries(OPTIONS)) {
        for (const option of options) fields[name].add(new Option(option, option));
    }

    fields.namedItem("name").value = user.name;
    fields.email.value = user.email;
    for (const key of ["age", "roleCategory", "address", "area", "roleType", "window", "time", "dbs", "employer"]) {
        if (profile[key] != null) fields[key].value = profile[key];
    }
    fields.remote.checked = profile.remote;
    for (const cause of fields.causes) cause.checked = profile.causes?.includes(cause.value);
    setup_skills(skills);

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
            console.error(error);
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
        const approved = sum_hours(entries);
        document.getElementById("total").textContent = approved + " hrs";
        document.getElementById("approved").textContent = approved;
        document.getElementById("pending").textContent = sum_hours(entries, "pending");

        const table = document.querySelector(".record tbody");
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
            console.error(error);
            message.textContent = "Could not save your hours. Check your browser storage settings.";
        }
    });
}

export default function main() {
    const user = get_current_user();
    if (!user) return window.location.replace("/registration.html");

    document.getElementById("profile-name").textContent = user.name;
    if (user.type === "volunteer") {
        setup_tabs();
        setup_preferences(user);
        setup_hours(user.id);
    } else {
        document.getElementById("volunteer").hidden = true;
        document.getElementById("intro").textContent = user.email + " · " + (get_profile(user.id)?.org || "LoveBrum Admin");
    }

    document.getElementById("profile").hidden = false;

    // A cached page or a second tab may belong to a previous session.
    function check_session() {
        if (get_current_user()?.id !== user.id) window.location.reload();
    }

    window.addEventListener("pageshow", check_session);
    window.addEventListener("storage", check_session);
}
