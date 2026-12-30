import setup_navbar from "./components/navbar.js";
import setup_footer from "./components/footer.js";
import setup_page from "./core/page_router.js";
import { report_page_error } from "./core/error_handler.js";
import { setup_storage, increment_site_views } from "./services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

export default async function main() {
  try {
    setup_storage();
    increment_site_views();

    await setup_navbar();
    await setup_footer();
    await setup_page();
  } catch(err) {
    report_page_error(FILENAME, main.name, "Could not initialise the page", err);

    // A failed startup may leave forms without their submit handlers.
    for (const form of document.forms) form.inert = true;

    const message = document.createElement("p");
    message.className = "container";
    message.setAttribute("role", "alert");
    message.textContent = "This page could not finish loading. Please refresh and try again.";
    document.querySelector("main")?.before(message);
  }
};

document.addEventListener("DOMContentLoaded", main);