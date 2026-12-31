import { report_page_error } from "../../core/error_handler.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

async function copy_details(text) {
    if (!navigator.clipboard?.writeText) return false;
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (error) {
        if (error.name !== "NotAllowedError") {
            report_page_error(FILENAME, copy_details.name, "Could not copy role details", error);
        }
        return false;
    }
}

export default function setup_sharing() {
    const panel = document.getElementById("share-role");
    const message = panel.querySelector('[role="status"]');
    const hint = message.textContent;
    const details = panel.querySelector("textarea");

    panel.querySelector("button").addEventListener("click", async () => {
        const text = details.value;
        const copied = await copy_details(text);
        // The selected role can change while the browser asks for clipboard access.
        if (text !== details.value) return;
        message.textContent = copied ? "Role details and link copied." : "Select and copy the role details below.";
        details.hidden = copied;
        if (!copied) {
            details.focus();
            details.select();
        }
    });

    return function show_sharing(role) {
        const link = new URL("/opportunities.html", window.location.origin);
        link.searchParams.set("role", role.id);
        details.value = [
            role.title + " — " + role.charity.org,
            role.location + " · " + role.commitment,
            "Volunteers needed: " + role.needed,
            link.href
        ].join("\n");
        details.hidden = true;
        message.textContent = hint;
    };
}
