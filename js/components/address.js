import throw_page_error, { report_page_error } from "../core/error_handler.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();
const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;

export function get_postcode(address) {
    return address.match(UK_POSTCODE)?.[0];
}

async function check_postcode(postcode, signal) {
    const code = postcode.replace(/\s/g, "").toUpperCase();
    const response = await fetch(`https://api.postcodes.io/postcodes/${code}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
        referrerPolicy: "no-referrer"
    });

    if (response.status === 404) return false;
    if (!response.ok) {
        throw_page_error(FILENAME, check_postcode.name, `Postcode lookup failed (HTTP ${response.status})`);
    }

    const data = await response.json().catch(() => null);
    if (typeof data?.result?.postcode !== "string") {
        throw_page_error(FILENAME, check_postcode.name, "Invalid postcode response");
    }
    return data.result.postcode.replace(/\s/g, "") === code;
}

export function setup_address(form, show_message) {
    const submit = form.querySelector('[type="submit"]');
    let lookup;

    // Editing any field invalidates the form data captured before the lookup.
    form.addEventListener("input", () => lookup?.abort());
    document.addEventListener("signed-in", () => lookup?.abort());

    return async function check_address(address) {
        if (lookup) return false;
        const postcode = get_postcode(address);
        if (!postcode) {
            show_message("Include a UK postcode in your address, for example B11 2BF.");
            return false;
        }
        if (!/\p{L}/u.test(address.replace(postcode, ""))) {
            show_message("Include your street or building name with your postcode.");
            return false;
        }

        lookup = new AbortController();
        submit.disabled = true;
        show_message("Checking your postcode…");
        try {
            const valid = await check_postcode(postcode, lookup.signal);
            if (lookup.signal.aborted) return false;
            if (!valid) show_message("Postcode not found. Check it and try again.");
            return valid;
        } catch (error) {
            if (lookup.signal.aborted) return false;
            report_page_error(FILENAME, check_postcode.name, "Postcode lookup failed", error);
            show_message("We couldn't check your postcode. Please try again.");
            return false;
        } finally {
            lookup = null;
            submit.disabled = false;
        }
    };
}
