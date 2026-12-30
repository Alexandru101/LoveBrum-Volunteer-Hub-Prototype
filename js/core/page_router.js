import throw_page_error from "./error_handler.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

// Register new pages here: filename -> lazy loader for that page's module
const WEBPAGES = {
  "index.html": () => import("/js/webpages/home/home.js"),
  "opportunities.html": () => import("/js/webpages/opportunities/opportunities.js"),
  "profile.html": () => import("/js/webpages/profile/profile.js"),
  "registration.html": () => import("/js/webpages/registration/registration.js")
};

export default async function setup_page() {
  // If the path has no filename (e.g. '/'), then default to 'index.html'
  const current_page_url = window.location.pathname.split("/").pop() || "index.html";

  const load_page_func = WEBPAGES[current_page_url];
  if (typeof load_page_func !== "function")
    throw_page_error(FILENAME, setup_page.name, `No module registered for the current page -> ${current_page_url}`);

  try {
    const page_module = await load_page_func();
    if (typeof page_module.default !== "function")
      throw_page_error(FILENAME, setup_page.name, `This page module has no valid default function exported -> ${current_page_url}`);

    await page_module.default();
  } catch (error) {
    throw_page_error(FILENAME, setup_page.name, `Could not start ${current_page_url}`, error);
  }
};