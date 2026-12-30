import throw_page_error, { report_page_error } from "../core/error_handler.js";
import load_html from "./load_html.js";
import { reset_storage } from "../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

const FOOTER_HTML_FILEPATH = "../../components/footer.html";
const FOOTER_CSS_FILEPATH = "../../css/components/footer.css";

function init_footer_events() {
  const func_name = init_footer_events.name;
  
  const footer_logout = document.getElementById("footer_logout");
  if (!footer_logout) throw_page_error(FILENAME, func_name, "Not found footer 'footer_logout' element");

  function wipe_data() {
    try {
      reset_storage();
      window.location.reload();
    } catch (error) {
      report_page_error(FILENAME, wipe_data.name, "Could not reset saved data", error);
      window.alert("Could not clear all saved data. Check your browser storage settings.");
    }
  };

  footer_logout.addEventListener("click", wipe_data);
};

export default async function setup_footer() {
  const func_name = setup_footer.name;

  const footer = document.getElementById("footer");
  if (!footer) throw_page_error(FILENAME, func_name, "Not found 'footer' element");

  footer.innerHTML = await load_html(FOOTER_HTML_FILEPATH, FILENAME, func_name);

  if (!document.querySelector(`link[href="${FOOTER_CSS_FILEPATH}"]`)) {
    const footer_CSS = document.createElement("link");

    footer_CSS.rel = "stylesheet";
    footer_CSS.href = FOOTER_CSS_FILEPATH;

    document.head.appendChild(footer_CSS);
  }

  init_footer_events();
};