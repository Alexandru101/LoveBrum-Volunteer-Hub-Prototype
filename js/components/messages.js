import { report_page_error } from "../core/error_handler.js";
import { get_messages } from "../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

export default function render_messages(thread, user_id, empty = "") {
    const messages = document.getElementById("messages");
    const { role_id, volunteer_id, name } = thread;
    let history;
    try {
        history = get_messages(role_id, volunteer_id);
    } catch (error) {
        report_page_error(FILENAME, render_messages.name, "Could not load the conversation", error);
        messages.textContent = "Could not load this conversation. Please refresh and try again.";
        return;
    }
    messages.textContent = history.length ? "" : empty;
    for (const message of history) {
        const row = document.createElement("p");
        const sender = document.createElement("strong");
        const body = document.createElement("span");
        const sent = message.senderId === user_id;
        if (sent) row.className = "sent";
        const time = new Date(message.sentAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
        sender.textContent = (sent ? "You" : name) + " · " + time;
        body.textContent = message.text;
        row.append(sender, body);
        messages.append(row);
    }
    messages.scrollTop = messages.scrollHeight;
}
