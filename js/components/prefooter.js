import throw_page_error from "../core/error_handler.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

const PREFOOTER_HTML_FILEPATH = "../../components/prefooter.html";
const PREFOOTER_CSS_FILEPATH = "../../css/components/prefooter.css";

export default async function setup_prefooter() {
    const func_name = setup_prefooter.name;

    const prefooter = document.getElementById("pre-footer");
    if (!prefooter) throw_page_error(FILENAME, func_name, "Not found 'prefooter' element");

    const response = await fetch(PREFOOTER_HTML_FILEPATH);
    if (!response.ok) throw_page_error(FILENAME, func_name, "Failed to fetch prefooter HTML");

    const prefooter_HTML = await response.text();
    prefooter.innerHTML = prefooter_HTML;

    if (!document.querySelector(`link[href="${PREFOOTER_CSS_FILEPATH}"]`)) {
        const prefooter_CSS = document.createElement("link");

        prefooter_CSS.rel = "stylesheet";
        prefooter_CSS.href = PREFOOTER_CSS_FILEPATH;

        document.head.appendChild(prefooter_CSS)
    }
};