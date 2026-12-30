import throw_page_error, { report_page_error } from "../../core/error_handler.js";
import { create_account, get_user, login } from "../../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();
const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;

const DEMO_USERS = {
    volunteer: "users_bob",
    charity: "users_tabor",
    business: "users_biz",
    admin: "users_admin"
};

function try_storage(action, failure_message = "Could not sign in. Check your browser storage settings.") {
    try {
        return action();
    } catch (error) {
        report_page_error(FILENAME, try_storage.name, failure_message, error);
        return { ok: false, error: failure_message };
    }
}

function show_message(message, text) {
    for (const previous of document.querySelectorAll('#registration [role="status"]')) {
        previous.hidden = true;
    }
    message.textContent = text;
    message.hidden = false;
}

function build_profile(data) {
    if (data.participation === "volunteer") {
        return {
            age: Number(data.age),
            roleCategory: data["profile-type"],
            address: data.address.trim(),
            area: "", remote: false, roleType: "Either",
            skills: [], causes: [], window: "Flexible", time: "Flexible",
            dbs: "No DBS", employer: ""
        };
    }

    const organisation = { org: data.org.trim(), contact: data.email.trim() };
    return data.participation === "charity"
        ? { ...organisation, area: "", mission: "", consent: data.consent === "on" }
        : { ...organisation, employees: 0, interests: "" };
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

function setup_signup_form() {
    const form = document.querySelector(".signup");
    const fields = form.elements;
    const message = document.getElementById("signup-message");
    const submit = form.querySelector('[type="submit"]');
    let lookup;

    function update_fields() {
        const volunteer = fields.participation.value === "volunteer";

        for (const field of [fields.age, fields["profile-type"], fields.address, fields.org]) {
            field.disabled = field === fields.org ? volunteer : !volunteer;
            field.closest(".form-field").hidden = field.disabled;
        }

        fields.consent.disabled = fields.participation.value !== "charity";
        fields.consent.closest("label").hidden = fields.consent.disabled;
        if (fields.consent.disabled) fields.consent.checked = false;
    };

    async function signup(event) {
        event.preventDefault();
        if (lookup) return;

        const data = Object.fromEntries(new FormData(form));
        const { participation: type, name, email, password } = data;
        const profile = build_profile(data);

        if (type === "volunteer") {
            const postcode = profile.address.match(UK_POSTCODE)?.[0];
            if (!postcode) return show_message(message, "Include a UK postcode in your address, for example B11 2BF.");
            if (!/\p{L}/u.test(profile.address.replace(postcode, ""))) {
                return show_message(message, "Include your street or building name with your postcode.");
            }

            lookup = new AbortController();
            submit.disabled = true;
            show_message(message, "Checking your postcode…");
            try {
                const valid = await check_postcode(postcode, lookup.signal);
                if (lookup.signal.aborted) return;
                if (!valid) return show_message(message, "Postcode not found. Check it and try again.");
            } catch (error) {
                if (lookup.signal.aborted) return;
                report_page_error(FILENAME, check_postcode.name, "Postcode lookup failed", error);
                show_message(message, "We couldn't check your postcode. Please try again.");
                return;
            } finally {
                lookup = null;
                submit.disabled = false;
            }
        } else if (!profile.org) {
            return show_message(message, "Enter your organisation name.");
        }

        const account = try_storage(
            () => create_account({ type, name, email, password }, profile),
            "Could not save your account. Check your browser storage settings."
        );
        if (!account.ok) return show_message(message, account.error);

        const session = try_storage(() => login(email, password));
        if (session.ok) document.dispatchEvent(new Event("signed-in"));
        form.reset();
        fields.participation.value = type;
        update_fields();
        show_message(message, session.ok ? "Account created. You are now signed in." : "Account created. Please sign in.");
        message.focus();
    };

    update_fields();

    // Browser validation can prevent the submit event from firing.
    form.addEventListener("invalid", (event) => {
        const first_invalid = Array.from(fields).find(field => !field.validity.valid);
        if (event.target === first_invalid) show_message(message, first_invalid.validationMessage);
    }, true);

    form.querySelector(".radio-group").addEventListener("change", update_fields);
    form.addEventListener("input", () => {
        lookup?.abort();
        message.hidden = true;
    });
    document.addEventListener("signed-in", () => lookup?.abort());
    form.addEventListener("submit", signup);
};

function sign_in(message, authenticate) {
    const result = try_storage(authenticate);
    if (result.ok) document.dispatchEvent(new Event("signed-in"));
    show_message(message, result.ok ? `Signed in as ${result.user.name}.` : result.error);
    message.focus();
    return result.ok;
}

function setup_login_form() {
    const form = document.querySelector(".signin");
    const message = document.getElementById("signin-message");

    form.addEventListener("input", () => { message.hidden = true; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const { email, password } = form.elements;
        if (sign_in(message, () => login(email.value, password.value))) {
            form.reset();
        }
    });
};

function login_demo(role) {
    const user = get_user(DEMO_USERS[role]);
    if (!user || user.type !== role) {
        return { ok: false, error: "This demo account is unavailable." };
    }

    return login(user.email, user.password);
}

function setup_demo_accounts() {
    const message = document.getElementById("demo-message");

    for (const button of document.querySelectorAll(".demo-buttons [data-role]")) {
        button.addEventListener("click", () => {
            sign_in(message, () => login_demo(button.dataset.role));
        });
    }
};

export default function main() {
    setup_signup_form();
    setup_login_form();
    setup_demo_accounts();

    const params = new URLSearchParams(window.location.search);
    if (params.get("next") === "opportunities") {
        document.addEventListener("signed-in", () => {
            const page = new URL("/opportunities.html", window.location.origin);
            if (params.has("role")) page.searchParams.set("role", params.get("role"));
            window.location.replace(page);
        });
    }
};
