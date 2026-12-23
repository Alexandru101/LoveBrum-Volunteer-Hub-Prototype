import throw_page_error from "../core/error_handler.js";
import { reset_storage } from "../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

const FOOTER_HTML_FILEPATH = "../../components/footer.html";
const FOOTER_CSS_FILEPATH = "../../css/components/footer.css";

function init_footer_events() {
  const func_name = init_footer_events.name;
  
  const footer_logout = document.getElementById("footer_logout");
  if (!footer_logout) throw_page_error(FILENAME, func_name, "Not found footer 'footer_logout' element");

  function wipe_data() {
    reset_storage();
    window.location.reload();
  };

  footer_logout.addEventListener("click", wipe_data);
};

export default async function setup_footer() {
  const func_name = setup_footer.name;

  const footer = document.getElementById("footer");
  if (!footer) throw_page_error(FILENAME, func_name, "Not found 'footer' element");

  const response = await fetch(FOOTER_HTML_FILEPATH);
  if (!response.ok) throw_page_error(FILENAME, func_name, "Failed to fetch footer HTML");

  const footer_HTML = await response.text();
  footer.innerHTML = footer_HTML;

  if (!document.querySelector(`link[href="${FOOTER_CSS_FILEPATH}"]`)) {
    const footer_CSS = document.createElement("link");

    footer_CSS.rel = "stylesheet";
    footer_CSS.href = FOOTER_CSS_FILEPATH;

    document.head.appendChild(footer_CSS);
  }

  init_footer_events();
};