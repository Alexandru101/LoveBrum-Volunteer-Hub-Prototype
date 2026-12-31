import { report_page_error } from "../../core/error_handler.js";
import { setup_address } from "../../components/address.js";
import { create_account, get_user, login } from "../../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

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

function setup_signup_form() {
    const form = document.querySelector(".signup");
    const fields = form.elements;
    const message = document.getElementById("signup-message");
    const check_address = setup_address(form, text => show_message(message, text));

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

        const data = Object.fromEntries(new FormData(form));
        const { participation: type, name, email, password } = data;
        const profile = build_profile(data);

        if (type === "volunteer") {
            if (!await check_address(profile.address)) return;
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
    form.addEventListener("input", () => { message.hidden = true; });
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
    const params = new URLSearchParams(window.location.search);
    if (params.get("type") === "charity") {
        document.querySelector(".signup").elements.participation.value = "charity";
    }

    setup_signup_form();
    setup_login_form();
    setup_demo_accounts();

    document.addEventListener("signed-in", () => {
        const next = params.get("next");
        if (next === "opportunities") {
            const page = new URL("/opportunities.html", window.location.origin);
            if (params.has("role")) page.searchParams.set("role", params.get("role"));
            if (window.location.hash === "#details") page.hash = "#details";
            window.location.replace(page);
        } else {
            window.location.replace(next === "hours" ? "/profile.html#hours" : "/profile.html");
        }
    });
};
