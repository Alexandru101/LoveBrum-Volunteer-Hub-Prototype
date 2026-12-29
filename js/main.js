import setup_navbar from "./components/navbar.js";
import setup_footer from "./components/footer.js";
import setup_page from "./core/page_router.js";
import { setup_storage, increment_site_views } from "./services/storage.js";

export default async function main() {
  try {
    setup_storage();
    increment_site_views();

    await setup_navbar();
    await setup_footer();
    await setup_page();
  } catch(err) {
    console.error(err);
  }
};

document.addEventListener("DOMContentLoaded", main);