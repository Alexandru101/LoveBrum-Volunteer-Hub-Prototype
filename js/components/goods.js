import { report_page_error } from "../core/error_handler.js";
import { get_goods, get_profile, add_good, claim_good } from "../services/storage.js";
import { setup_fields } from "./fields.js";
import load_html from "./load_html.js";
import save from "./save.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function setup_listings(user, container, template) {
    const donor = user.type === "business";
    const charity = user.type === "charity";
    const list = container.querySelector(donor ? "#business-goods" : "#goods-list");
    const message = container.querySelector('[role="status"]');

    if (user.type === "admin") {
        container.querySelector("h2 + p").textContent = "See which donations are available and which charities have claimed them.";
    }

    function claim(listing) {
        if (!window.confirm("Claim “" + listing.item + "” for your charity?")) return;
        const claimed = save(() => claim_good(listing.id, user.id), message);
        if (claimed) message.textContent = "Item claimed. Email the business to arrange collection.";
        refresh_goods();
    }

    function render_goods() {
        const rows = document.createDocumentFragment();
        for (const listing of get_goods()) {
            if (donor && listing.donorId !== user.id) continue;
            if (charity && listing.claimedBy && listing.claimedBy !== user.id) continue;

            const business = get_profile(listing.donorId);
            if (!business) continue;

            const row = template.content.firstElementChild.cloneNode(true);
            row.querySelector("strong").textContent = listing.item;
            row.querySelector("p").textContent = donor ? listing.area : business.org + " · " + listing.area;

            const badge = row.querySelector(".badge");
            if (charity && !listing.claimedBy) {
                const button = row.querySelector("button");
                button.hidden = false;
                button.addEventListener("click", () => claim(listing));
            } else if (charity) {
                badge.hidden = false;
                badge.textContent = "Claimed by your charity";
                const contact = row.querySelector("a");
                contact.hidden = false;
                contact.href = "mailto:" + business.contact;
                contact.textContent = "Arrange collection with " + business.contact;
            } else {
                badge.hidden = false;
                const claimant = listing.claimedBy && get_profile(listing.claimedBy);
                badge.textContent = listing.claimedBy ? "Claimed by " + (claimant?.org || "a charity") : "Available";
            }
            rows.append(row);
        }

        if (!rows.childElementCount) {
            rows.textContent = donor ? "You haven’t listed any items yet." : "No items available at the moment.";
        }
        list.replaceChildren(rows);
    }

    function refresh_goods() {
        try {
            render_goods();
        } catch (error) {
            report_page_error(FILENAME, render_goods.name, "Could not refresh the listings", error);
            message.textContent = "Could not refresh the listings. Please reload the page.";
        }
    }

    render_goods();
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) refresh_goods();
    });
    window.addEventListener("storage", (event) => {
        if (["lb_goods", "lb_businesses", "lb_charities"].includes(event.key)) refresh_goods();
    });

    if (!donor) return;
    const form = container.querySelector("#offer");
    setup_fields(form);
    form.addEventListener("input", () => { message.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const item = form.elements.namedItem("item").value;
        const area = form.elements.area.value;
        if (!save(() => add_good(user.id, item, area), message)) return;
        form.reset();
        message.textContent = "Item listed.";
        refresh_goods();
    });
}

export async function setup_goods(user, container) {
    container.textContent = "Loading surplus goods…";
    try {
        const templates = document.createElement("template");
        templates.innerHTML = await load_html("/components/goods.html", FILENAME, setup_goods.name);
        const panel = user.type === "business" ? "#business-panel" : "#goods-panel";
        container.replaceChildren(templates.content.querySelector(panel).content);
        setup_listings(user, container, templates.content.querySelector("#goods-template"));
    } catch (error) {
        report_page_error(FILENAME, setup_goods.name, "Could not load surplus goods", error);
        container.textContent = "Could not load surplus goods. Please refresh and try again.";
    }
}
