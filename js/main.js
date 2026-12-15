import setup_page from "./core/page_router.js";

export default async function main() {
  try {
    await setup_page();
  } catch(err) {
    console.error(err.message);
  }
};

document.addEventListener("DOMContentLoaded", main);