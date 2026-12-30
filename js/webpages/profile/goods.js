import { get_goods, get_profile, add_good, claim_good } from "../../services/storage.js";
import { setup_fields } from "./fields.js";
import save from "../../components/save.js";

export function setup_goods(user) {
    const donor = user.type === "business";
    const list = document.getElementById(donor ? "business-goods" : "charity-goods");
    const template = document.getElementById("goods-template");
    const form = document.getElementById("offer");
    const message = (donor ? form : document.getElementById("marketplace")).querySelector('[role="status"]');

    function claim(listing) {
        if (!window.confirm("Claim “" + listing.item + "” for your charity?")) return;
        const claimed = save(() => {
            const result = claim_good(listing.id, user.id);
            render_goods();
            return result;
        }, message);
        if (claimed) {
            message.textContent = "Item claimed. Email the business to arrange collection.";
        }
    }

    function render_goods() {
        const items = get_goods().filter(listing => donor
            ? listing.donorId === user.id
            : !listing.claimedBy || listing.claimedBy === user.id
        );
        list.replaceChildren();
        if (!items.length) {
            list.textContent = donor ? "You haven’t listed any items yet." : "No items available at the moment.";
        }

        for (const listing of items) {
            const row = template.content.firstElementChild.cloneNode(true);
            const badge = row.querySelector(".badge");
            const area = row.querySelector("p");
            row.querySelector("strong").textContent = listing.item;
            if (donor) {
                area.textContent = listing.area;
                badge.hidden = false;
                badge.textContent = listing.claimedBy ? "Claimed by " + get_profile(listing.claimedBy).org : "Available";
            } else {
                const business = get_profile(listing.donorId);
                area.textContent = business.org + " · " + listing.area;
                if (listing.claimedBy) {
                    badge.hidden = false;
                    badge.textContent = "Claimed by your charity";
                    const contact = row.querySelector("a");
                    contact.hidden = false;
                    contact.href = "mailto:" + business.contact;
                    contact.textContent = "Arrange collection with " + business.contact;
                } else {
                    const button = row.querySelector("button");
                    button.hidden = false;
                    button.addEventListener("click", () => claim(listing));
                }
            }
            list.append(row);
        }
    }

    render_goods();
    if (!donor) return;

    setup_fields(form);
    form.addEventListener("input", () => { message.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const item = form.elements.namedItem("item").value;
        const area = form.elements.area.value;
        if (!save(() => add_good(user.id, item, area), message)) return;
        form.reset();
        render_goods();
        message.textContent = "Item listed.";
    });
}
