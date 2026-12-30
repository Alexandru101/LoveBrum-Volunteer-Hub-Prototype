import save from "../../components/save.js";
import throw_page_error from "../../core/error_handler.js";
import { get_current_user, get_profile, get_goods, add_manual_request } from "../../services/storage.js";
import { get_opportunities } from "./matching.js";
import { setup_details } from "./role.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function setup_filters(roles, render) {
    const focus = document.getElementById("focus");
    const location = document.getElementById("location");
    const schedule = document.getElementById("schedule");
    const clear = document.getElementById("clear");

    function add_options(field, values) {
        for (const value of [...new Set(values)].sort()) field.add(new Option(value, value));
    }

    add_options(focus, roles.map(role => role.cause));
    add_options(location, roles.map(role => role.area));
    add_options(schedule, roles.flatMap(role => role.schedule));

    document.getElementById("filters").addEventListener("change", () => {
        render(roles.filter(role =>
            (!focus.value || role.cause === focus.value) &&
            (!location.value || role.area === location.value) &&
            (!schedule.value || role.schedule.includes(schedule.value))
        ));
    });

    clear.hidden = !roles.length;
    if (!roles.length) {
        document.querySelector("#empty h2").textContent = "No roles available right now";
        document.querySelector("#empty p").textContent = "Ask LoveBrum to help you find a role below.";
    }
    clear.addEventListener("click", () => {
        focus.value = "";
        location.value = "";
        schedule.value = "";
        render(roles);
        focus.focus();
    });
}

function setup_results(page, roles, user_id, role_id) {
    const list = document.getElementById("roles");
    const template = document.getElementById("role-card");
    const details = document.getElementById("details");
    const show_role = setup_details(user_id);
    let selected;

    function select(card, role) {
        selected?.setAttribute("aria-pressed", "false");
        selected = card;
        card.setAttribute("aria-pressed", "true");
        show_role(role);
    }

    function render(results, preferred_id) {
        page.classList.remove("viewing");
        const label = results.length === 1 ? " opportunity" : " opportunities";
        document.getElementById("count").textContent = results.length + label;
        document.getElementById("results").hidden = !results.length;
        document.getElementById("empty").hidden = Boolean(results.length);
        list.replaceChildren();

        const preferred = results.find(role => role.id === preferred_id);
        const current = preferred || results[0];
        document.getElementById("unavailable").hidden = !preferred_id || Boolean(preferred) || !results.length;
        for (const role of results) {
            const card = template.content.firstElementChild.cloneNode(true);
            card.querySelector(".organisation-name").textContent = role.charity.org;
            card.querySelector(".title").textContent = role.title;
            card.querySelector(".score").textContent = role.score + "/4 match";
            card.querySelector(".location").textContent = role.location;
            card.querySelector(".commitment").textContent = role.commitment;
            card.setAttribute("aria-pressed", "false");
            list.append(card);
            if (role === current) select(card, role);

            card.addEventListener("click", () => {
                select(card, role);
                page.classList.add("viewing");
                document.getElementById("role-title").focus({ preventScroll: true });
                if (details.getBoundingClientRect().top < 0) details.scrollIntoView();
            });
        }
        if (preferred) page.classList.add("viewing");
    }

    document.getElementById("back").addEventListener("click", () => {
        page.classList.remove("viewing");
        selected.focus();
    });

    setup_filters(roles, render);
    render(roles, role_id);
}

function setup_support(user_id) {
    const form = document.getElementById("request");
    const status = form.querySelector('[role="status"]');
    form.addEventListener("input", () => { status.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!save(() => add_manual_request(user_id, form.elements.help.value), status)) return;
        form.reset();
        status.textContent = "Your search request has been sent to LoveBrum.";
    });

    const goods = document.getElementById("goods");
    for (const listing of get_goods()) {
        if (listing.claimedBy) continue;
        const business = get_profile(listing.donorId);
        if (!business) continue;

        const row = document.createElement("article");
        const donor = document.createElement("p");
        const item = document.createElement("strong");
        donor.textContent = business.org + " · " + listing.area;
        item.textContent = listing.item;
        row.append(donor, item);
        goods.append(row);
    }
    if (!goods.childElementCount) goods.textContent = "No items available at the moment.";
}

export default function main() {
    const user = get_current_user();
    const role_id = new URLSearchParams(window.location.search).get("role");
    if (!user) {
        const next = new URL("/registration.html?next=opportunities", window.location.origin);
        if (role_id) next.searchParams.set("role", role_id);
        return window.location.replace(next);
    }
    if (user.type !== "volunteer") return window.location.replace("/profile.html");

    const profile = get_profile(user.id);
    if (!profile) throw_page_error(FILENAME, main.name, "Missing volunteer profile");

    const page = document.getElementById("opportunities");
    setup_results(page, get_opportunities(profile), user.id, role_id);
    setup_support(user.id);
    page.hidden = false;

    function check_session(event) {
        // Age, role visibility and logo permission can change in another tab.
        const changed = ["lb_volunteers", "lb_roles", "lb_charities"].includes(event.key);
        if (changed || event.persisted || get_current_user()?.id !== user.id) window.location.reload();
    }

    window.addEventListener("pageshow", check_session);
    window.addEventListener("storage", check_session);
}
