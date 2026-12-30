import { report_page_error } from "../../core/error_handler.js";
import { get_business_volunteers, get_hours_for_volunteer, get_user, sum_hours } from "../../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function get_report(profile) {
    const members = get_business_volunteers(profile.userId).map(volunteer => {
        const hours = get_hours_for_volunteer(volunteer.userId);
        return {
            name: get_user(volunteer.userId).name,
            approved: sum_hours(hours),
            pending: sum_hours(hours, "pending"),
            skills: volunteer.skills?.join(", ") || "None listed"
        };
    });
    return {
        org: profile.org,
        members,
        approved: members.reduce((sum, member) => sum + member.approved, 0),
        pending: members.reduce((sum, member) => sum + member.pending, 0)
    };
}

function csv_cell(value) {
    // Keep names as text when the report is opened in a spreadsheet.
    const text = String(value).replace(/^\s*[=+\-@]/, "'$&");
    return '"' + text.replaceAll('"', '""') + '"';
}

function download_report(report) {
    const rows = [
        ["Business", report.org],
        ["Team sign-ups", report.members.length],
        [],
        ["Employee", "Approved hours", "Pending hours"],
        ...report.members.map(member => [member.name, member.approved, member.pending]),
        ["Total", report.approved, report.pending]
    ];
    const csv = rows.map(row => row.map(csv_cell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.download = "LoveBrum-team-hours.csv";
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    link.click();
}

export function setup_team(admin = false) {
    const table = document.querySelector("#team table");
    const headings = table.tHead.rows[0].cells;
    const body = table.tBodies[0];
    const download = document.getElementById("download-report");
    const help = document.getElementById("team-help");
    let report;

    headings[3].hidden = admin;
    download.addEventListener("click", () => {
        try {
            download_report(report);
        } catch (error) {
            report_page_error(FILENAME, download_report.name, "Could not download the team report", error);
            window.alert("Could not download the team report. Please try again.");
        }
    });

    return function render_team(profile) {
        report = get_report(profile);
        const count = report.members.length;
        document.getElementById("team-count").textContent = count;
        document.getElementById("team-approved").textContent = report.approved;
        document.getElementById("workforce").textContent = profile.employees;
        help.textContent = "Totals include all hours logged by current team members.";
        if (!admin) help.textContent += " Ask volunteers to enter " + report.org + " as their employer in My profile.";
        table.hidden = !count;
        download.disabled = !count;
        document.getElementById("empty-team").hidden = count > 0;

        body.replaceChildren();
        for (const member of report.members) {
            const row = body.insertRow();
            row.insertCell().textContent = member.name;
            const values = [member.approved, member.pending].map(hours => hours + (hours === 1 ? " hr" : " hrs"));
            if (!admin) values.push(member.skills);
            for (const value of values) {
                const cell = row.insertCell();
                cell.dataset.label = headings[cell.cellIndex].textContent;
                cell.textContent = value;
            }
        }
    };
}
