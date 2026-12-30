import throw_page_error from "../core/error_handler.js";

export default async function load_html(filepath, filename, func_name) {
    try {
        const response = await fetch(filepath);
        if (!response.ok) {
            throw_page_error(filename, func_name, `Failed to fetch ${filepath} (HTTP ${response.status})`);
        }
        return await response.text();
    } catch (error) {
        throw_page_error(filename, func_name, `Could not load ${filepath}`, error);
    }
}
