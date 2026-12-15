import setup_navbar from "./components/navbar.js";
import setup_page from "./core/page_router.js";

export default async function main() {
  try {
    await setup_navbar();
    await setup_page();
  } catch(err) {
    console.error(err);
  }
};

document.addEventListener("DOMContentLoaded", main);