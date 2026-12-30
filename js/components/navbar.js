import throw_page_error, { report_page_error } from "../core/error_handler.js";
import load_html from "./load_html.js";
import { get_current_user, logout } from "../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

const NAVBAR_HTML_FILEPATH = "../../components/navbar.html";
const NAVBAR_CSS_FILEPATH = "../../css/components/navbar.css";

function set_active_link() {
    const current_page = window.location.pathname;
    const navbar_links = document.querySelectorAll(".navbar-right-links a");

    navbar_links.forEach(link => {
        const page_link = new URL(link.href).pathname;

        if (page_link === current_page) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        }
    })

    if (current_page === "/") {
        const home_link = document.querySelector('.navbar-right-links a[href="/index.html"]');
        if (home_link) {
            home_link.classList.add("active");
            home_link.setAttribute("aria-current", "page");
        }
    }
};

function init_account_links() {
    const signin = document.getElementById("navbar-signin");
    const opportunities = document.getElementById("navbar-opportunities");
    const profile = document.getElementById("navbar-profile");
    const signout = document.getElementById("navbar-signout");
    const button = signout?.querySelector("button");
    if (!signin || !opportunities || !profile || !button) {
        throw_page_error(FILENAME, init_account_links.name, "Missing account links or sign-out button");
    }

    function update_links() {
        const user = get_current_user();
        opportunities.hidden = user?.type !== "volunteer";
        signin.hidden = Boolean(user);
        profile.hidden = !user;
        signout.hidden = !user;
    }

    button.addEventListener("click", () => {
        try {
            logout();
            window.location.replace("/registration.html");
        } catch (error) {
            report_page_error(FILENAME, init_account_links.name, "Could not sign out", error);
            window.alert("Could not sign out. Check your browser storage settings.");
        }
    });

    update_links();
    document.addEventListener("signed-in", update_links);
    window.addEventListener("pageshow", update_links);
    window.addEventListener("storage", update_links);
}

function init_mobile_events() {
    const func_name = init_mobile_events.name;

    const navbar_menu = document.querySelector(".navbar-menu");
    const navbar_links = document.querySelector(".navbar-right-links");
    const navbar_overlay = document.querySelector(".navbar-overlay");

    const missing_elements = [];
    if (!navbar_menu) missing_elements.push("navbar_menu");
    if (!navbar_links) missing_elements.push("navbar_links");
    if (!navbar_overlay) missing_elements.push("navbar_overlay");
    if (missing_elements.length > 0) 
        throw_page_error(FILENAME, func_name, `Not found elements -> ${missing_elements.join(", ")}`);

    function open_menu() {
        navbar_links.classList.add("active");
        navbar_overlay.classList.add("active");
        navbar_menu.setAttribute("aria-expanded", "true");
        navbar_menu.textContent = "x";
    };

    function close_menu(event) {
        const clicked_outside = !navbar_menu.contains(event.target) && !navbar_links.contains(event.target);
        if (clicked_outside) {
            navbar_links.classList.remove("active");
            navbar_overlay.classList.remove("active");
            navbar_menu.setAttribute("aria-expanded", "false");
            navbar_menu.textContent = "☰";
        }
    };

    function menu_handler(event) {
        if (event.target.matches("a")) {
            navbar_links.classList.remove("active")
            navbar_overlay.classList.remove("active")
            navbar_menu.setAttribute("aria-expanded", "false");
            navbar_menu.textContent = "☰";
        }
    };

    navbar_menu.addEventListener("click", open_menu);
    document.addEventListener("click", close_menu);
    navbar_links.addEventListener("click", menu_handler);
};

export default async function setup_navbar() {
    const func_name = setup_navbar.name;

    const navbar = document.getElementById("navbar");
    if (!navbar) throw_page_error(FILENAME, func_name, "Not found 'navbar' element");

    navbar.innerHTML = await load_html(NAVBAR_HTML_FILEPATH, FILENAME, func_name);

    if (!document.querySelector(`link[href="${NAVBAR_CSS_FILEPATH}"]`)) {
        const navbar_CSS = document.createElement("link");

        navbar_CSS.rel = "stylesheet";
        navbar_CSS.href = NAVBAR_CSS_FILEPATH;

        document.head.appendChild(navbar_CSS);
    }

    set_active_link();
    init_account_links();
    init_mobile_events();
};
