import render_messages from "../../components/messages.js";
import { report_page_error } from "../../core/error_handler.js";
import {
    get_roles_by_charity, get_all_applications, get_user, has_applied,
    get_hours_for_charity, approve_hours, get_messages_for_charity, send_message
} from "../../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function setup_hours(user_id, roles) {
    const list = document.getElementById("hour-list");
    const template = document.getElementById("hour-template");
    const applications = new Map(get_all_applications().map(application => [application.id, application]));

    function render_hours() {
        const entries = get_hours_for_charity(user_id);
        const pending = entries.filter(entry => entry.status === "pending");
        const approved = entries.filter(entry => entry.status === "approved");

        list.textContent = entries.length ? "" : "No volunteer hours logged yet.";
        for (const entry of [...pending, ...approved]) {
            const application = applications.get(entry.applicationId);
            const row = template.content.firstElementChild.cloneNode(true);
            row.querySelector("h4").textContent = get_user(application.volunteerId).name;
            row.querySelector(".role-name").textContent = roles.get(application.roleId);
            row.querySelector(".date").textContent = entry.date;
            row.querySelector(".duration").textContent = entry.hours + (entry.hours === 1 ? " hr" : " hrs");
            row.querySelector(".note").textContent = entry.note;

            const button = row.querySelector("button");
            const status = row.querySelector('[role="status"]');
            button.hidden = entry.status === "approved";
            row.querySelector(".badge").hidden = !button.hidden;
            button.addEventListener("click", () => {
                try {
                    const result = approve_hours(entry.id);
                    if (result.ok) render_hours();
                    else status.textContent = result.error;
                } catch (error) {
                    report_page_error(FILENAME, setup_hours.name, "Could not approve hours", error);
                    status.textContent = "Could not approve hours. Check your browser storage settings.";
                }
            });
            list.append(row);
        }
    }
    render_hours();
}

export function setup_activity(user) {
    const roles = new Map(get_roles_by_charity(user.id).map(role => [role.id, role.title]));
    setup_hours(user.id, roles);

    const form = document.getElementById("conversation");
    const { thread, reply } = form.elements;
    const status = form.querySelector('[role="status"]');
    const threads = [];

    function add_thread(role_id, volunteer_id, inbound = false) {
        const index = threads.findIndex(item => item.role_id === role_id && item.volunteer_id === volunteer_id);
        if (index !== -1) return index;
        const applied = has_applied(role_id, volunteer_id);
        if (!roles.has(role_id) || (!applied && !inbound)) return -1;

        const name = applied ? get_user(volunteer_id).name : "Volunteer";
        const matches = threads.filter(item => item.role_id === role_id && item.name === name).length;
        const label = matches ? name + " (" + (matches + 1) + ")" : name;
        thread.add(new Option(label + " — " + roles.get(role_id), threads.length));
        threads.push({ role_id, volunteer_id, name });
        return threads.length - 1;
    }

    function show_thread() {
        form.hidden = !threads.length;
        document.getElementById("inbox-empty").hidden = !form.hidden;
        if (form.hidden) return;

        reply.value = "";
        status.textContent = "";
        render_messages(threads[thread.selectedIndex], user.id, "No messages yet.");
    }

    for (const message of get_messages_for_charity(user.id)) {
        add_thread(message.roleId, message.volunteerId, message.senderId === message.volunteerId);
    }
    show_thread();
    thread.addEventListener("change", show_thread);
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (thread.selectedIndex === -1) return;
        const { role_id, volunteer_id } = threads[thread.selectedIndex];
        try {
            const result = send_message(role_id, volunteer_id, user.id, reply.value);
            if (result.ok) show_thread();
            status.textContent = result.ok ? "Message sent." : result.error;
        } catch (error) {
            report_page_error(FILENAME, setup_activity.name, "Could not send the message", error);
            status.textContent = "Could not send your message. Check your browser storage settings.";
        }
    });

    return function open_conversation(role_id, volunteer_id) {
        const index = add_thread(role_id, volunteer_id);
        if (index === -1) return;
        document.querySelector('[aria-controls="activity"]').click();
        thread.selectedIndex = index;
        show_thread();
        reply.focus();
    };
}
