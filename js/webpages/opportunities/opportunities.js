import save from "../../components/save.js";
import setup_tabs from "../../components/tabs.js";
import { setup_goods } from "../../components/goods.js";
import throw_page_error from "../../core/error_handler.js";
import { get_current_user, get_profile, get_goods, add_manual_request, get_role_with_charity } from "../../services/storage.js";
import { get_opportunities } from "./matching.js";
import { setup_details } from "./role.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function setup_filters(roles, render, volunteer) {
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
        document.querySelector("#empty p").textContent = volunteer
            ? "Ask LoveBrum to help you find a role below."
            : "Check back when charities have posted new roles.";
    } else if (!volunteer) {
        document.querySelector("#empty p").textContent = "Try a different focus area, location or schedule.";
    }
    clear.addEventListener("click", () => {
        focus.value = "";
        location.value = "";
        schedule.value = "";
        render(roles);
        focus.focus();
    });
}

// Only existing applicants can return to a closed role and its conversation.
function show_closed_application(page, user, role_id, show_role) {
    const role = get_role_with_charity(role_id);
    if (role?.status !== "closed") return false;

    const [application] = get_opportunities(user, [role]);
    if (!application) return false;

    page.classList.add("viewing", "previous");
    page.querySelector("h1").textContent = "Your application";
    page.querySelector('[data-account="volunteer"]').textContent = "This role is closed to new applications.";
    document.getElementById("back").addEventListener("click", () => window.location.assign("/opportunities.html"));
    show_role(application);
    return true;
}

function setup_results(page, roles, user, role_id) {
    const list = document.getElementById("roles");
    const template = document.getElementById("role-card");
    const details = document.getElementById("details");
    const show_role = setup_details(user);
    const volunteer = user.type === "volunteer";
    if (!volunteer) list.setAttribute("aria-label", "Open opportunities, newest first");
    let selected;

    if (volunteer && role_id && !roles.some(role => role.id === role_id)) {
        if (show_closed_application(page, user, role_id, show_role)) return;
    }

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
            const badge = card.querySelector(".score");
            if (volunteer) badge.textContent = role.score + "/4 match";
            else if (user.type === "business") badge.textContent = role.needed + " needed";
            else if (role.charityId === user.id) badge.textContent = "Your role";
            else badge.hidden = true;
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

    setup_filters(roles, render, volunteer);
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
        if (window.location.hash === "#details") next.hash = "#details";
        return window.location.replace(next);
    }
    const page = document.getElementById("opportunities");
    for (const element of page.querySelectorAll("[data-account]")) {
        element.hidden = element.dataset.account !== user.type;
    }

    if (user.type === "volunteer") {
        setup_support(user.id);
    } else if (["charity", "business", "admin"].includes(user.type)) {
        const business = user.type === "business";
        page.querySelector("h1").textContent = business ? "Opportunities for your team" : "Opportunities across Birmingham";
        if (business) page.querySelector('[aria-controls="browse"]').textContent = "Team volunteering";
        for (const field of page.querySelectorAll("[data-volunteer]")) field.remove();
        page.querySelector(".tabs").hidden = false;
        setup_tabs(page);
        setup_goods(user, document.getElementById("exchange"));
    } else {
        throw_page_error(FILENAME, main.name, "Unknown account type");
    }

    const roles = get_opportunities(user);
    setup_results(page, roles, user, role_id);
    page.hidden = false;

    if (roles.length && window.location.hash === "#details") {
        page.classList.add("viewing");
        document.getElementById("role-title").focus({ preventScroll: true });
        document.getElementById("details").scrollIntoView({ behavior: "instant" });
    }

    function check_session(event) {
        // Age, role visibility and logo permission can change in another tab.
        const changed = ["lb_volunteers", "lb_roles", "lb_charities"].includes(event.key);
        if (changed || event.persisted || get_current_user()?.id !== user.id) window.location.reload();
    }

    window.addEventListener("pageshow", check_session);
    window.addEventListener("storage", check_session);
}
