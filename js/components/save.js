import { report_page_error } from "../core/error_handler.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

export default function save(action, message) {
    try {
        const result = action();
        message.textContent = result.ok ? "" : result.error;
        return result.ok;
    } catch (error) {
        report_page_error(FILENAME, save.name, "Could not save changes", error);
        message.textContent = "Could not save changes. Check your browser storage settings.";
        return false;
    }
}
