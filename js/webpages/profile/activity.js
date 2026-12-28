import {
    get_roles_by_charity, get_all_applications, get_user, has_applied,
    get_hours_for_charity, approve_hours, get_messages_for_charity, get_messages, send_message
} from "../../services/storage.js";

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
                    console.error(error);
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
    const messages = document.getElementById("messages");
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

    function render_messages() {
        form.hidden = !threads.length;
        document.getElementById("inbox-empty").hidden = !form.hidden;
        if (form.hidden) return;

        reply.value = "";
        status.textContent = "";
        const { role_id, volunteer_id, name } = threads[thread.selectedIndex];
        const history = get_messages(role_id, volunteer_id);
        messages.textContent = history.length ? "" : "No messages yet.";
        for (const message of history) {
            const row = document.createElement("p");
            const sender = document.createElement("strong");
            const body = document.createElement("span");
            const sent = message.senderId === user.id;
            if (sent) row.className = "sent";
            const time = new Date(message.sentAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
            sender.textContent = (sent ? "You" : name) + " · " + time;
            body.textContent = message.text;
            row.append(sender, body);
            messages.append(row);
        }
        messages.scrollTop = messages.scrollHeight;
    }

    for (const message of get_messages_for_charity(user.id)) {
        add_thread(message.roleId, message.volunteerId, message.senderId === message.volunteerId);
    }
    render_messages();
    thread.addEventListener("change", render_messages);
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (thread.selectedIndex === -1) return;
        const { role_id, volunteer_id } = threads[thread.selectedIndex];
        try {
            const result = send_message(role_id, volunteer_id, user.id, reply.value);
            if (result.ok) render_messages();
            status.textContent = result.ok ? "Message sent." : result.error;
        } catch (error) {
            console.error(error);
            status.textContent = "Could not send your message. Check your browser storage settings.";
        }
    });

    return function open_conversation(role_id, volunteer_id) {
        const index = add_thread(role_id, volunteer_id);
        if (index === -1) return;
        document.querySelector('[aria-controls="activity"]').click();
        thread.selectedIndex = index;
        render_messages();
        reply.focus();
    };
}
