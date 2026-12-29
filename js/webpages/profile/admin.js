import {
    get_admin_stats, get_all_applications, get_all_messages, has_applied,
    get_role_with_charity, get_user, get_businesses, get_profile
} from "../../services/storage.js";
import { setup_team } from "./team.js";

function filter_records(table, matches, empty_text) {
    const rows = table.tBodies[0].rows;
    const message = table.nextElementSibling;
    let visible = 0;

    for (const row of rows) {
        row.hidden = !matches(row);
        if (!row.hidden) visible++;
    }
    table.hidden = !visible;
    message.hidden = visible > 0;
    message.textContent = rows.length ? "No matching results." : empty_text;
}

function setup_applications() {
    const table = document.querySelector("#overview table");
    const headings = table.tHead.rows[0].cells;
    const filter = document.getElementById("application-status");
    const applications = get_all_applications().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    for (const application of applications) {
        const role = get_role_with_charity(application.roleId);
        const volunteer = get_user(application.volunteerId);
        const date = new Date(application.createdAt).toLocaleDateString("en-GB", { dateStyle: "medium" });
        const row = table.tBodies[0].insertRow();
        row.dataset.status = application.status;
        row.insertCell().textContent = volunteer?.name ?? "Volunteer";
        for (const value of [role?.title ?? "Role unavailable", role?.charity?.org ?? "Charity", date]) {
            const cell = row.insertCell();
            cell.dataset.label = headings[cell.cellIndex].textContent;
            cell.textContent = value;
        }

        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = application.status[0].toUpperCase() + application.status.slice(1);
        row.insertCell().append(badge);
    }

    function filter_applications() {
        filter_records(table, row => !filter.value || row.dataset.status === filter.value, "No applications yet.");
    }

    filter.addEventListener("change", filter_applications);
    filter_applications();
}

function setup_messages() {
    const table = document.querySelector("#message-log table");
    const search = document.getElementById("message-search");

    for (const message of get_all_messages()) {
        const role = get_role_with_charity(message.roleId);
        const time = new Date(message.sentAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
        let sender = role?.charity?.org ?? "Charity";
        if (message.senderId === message.volunteerId) {
            const applied = has_applied(message.roleId, message.volunteerId);
            sender = applied ? get_user(message.volunteerId)?.name ?? "Volunteer" : "Volunteer";
        }

        const row = table.tBodies[0].insertRow();
        for (const value of [time, sender, role?.title ?? "Role unavailable", message.text]) {
            row.insertCell().textContent = value;
        }
    }

    function filter_messages() {
        const query = search.value.trim().toLowerCase();
        filter_records(table, row => row.textContent.toLowerCase().includes(query), "No messages yet.");
    }

    search.addEventListener("input", filter_messages);
    filter_messages();
}

function setup_reports() {
    const reports = document.getElementById("reports");
    const businesses = get_businesses();
    const picker = document.getElementById("company");
    if (!businesses.length) {
        reports.textContent = "No businesses have registered yet.";
        return;
    }

    reports.append(document.getElementById("team"));
    for (const business of businesses) picker.add(new Option(business.org, business.userId));

    const render_team = setup_team(true);
    picker.addEventListener("change", () => render_team(get_profile(picker.value)));
    render_team(businesses[0]);
}

export function setup_admin() {
    document.getElementById("profile").classList.add("organisation");
    document.querySelector(".welcome h1").textContent = "LoveBrum citywide activity";
    document.getElementById("intro").textContent = "See how volunteers are helping causes across Birmingham.";

    const stats = get_admin_stats();
    for (const total of document.querySelectorAll("#overview [data-stat]")) {
        total.textContent = stats[total.dataset.stat];
    }

    setup_applications();
    setup_messages();
    setup_reports();
}
