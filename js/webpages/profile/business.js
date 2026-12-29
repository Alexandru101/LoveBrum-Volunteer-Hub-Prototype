import { get_businesses, get_profile, update_business } from "../../services/storage.js";
import { save } from "./fields.js";
import { setup_team } from "./team.js";

export function setup_business(user) {
    const form = document.getElementById("business-details");
    const fields = form.elements;
    const message = form.querySelector('[role="status"]');
    const heading = document.querySelector(".welcome h1");
    const render_team = setup_team();
    const profile = get_profile(user.id);

    document.getElementById("profile").classList.add("organisation");
    document.getElementById("intro").textContent = "Track team hours and offer surplus goods to Birmingham charities.";
    heading.textContent = profile.org;
    render_team(profile);

    fields.namedItem("name").value = user.name;
    for (const key of ["org", "employees", "contact", "about", "interests"]) {
        fields[key].value = profile[key] ?? "";
    }

    form.addEventListener("input", () => { message.textContent = ""; });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const changes = {
            name: fields.namedItem("name").value.trim(),
            org: fields.org.value.trim(),
            employees: fields.employees.valueAsNumber,
            contact: fields.contact.value.trim(),
            about: fields.about.value.trim(),
            interests: fields.interests.value.trim()
        };
        if (!save(() => update_business(user.id, changes), message)) return;
        heading.textContent = changes.org;
        render_team(get_profile(user.id));
        message.textContent = "Business profile saved.";
    });
}

export function setup_reports() {
    const businesses = get_businesses();
    const picker = document.getElementById("company");
    const intro = document.getElementById("intro");
    document.getElementById("profile").classList.add("organisation");
    if (!businesses.length) {
        intro.textContent = "No businesses have registered yet.";
        document.getElementById("team").hidden = true;
        return;
    }

    intro.textContent = "Choose a business to view its team hours or download a report to share with it.";
    document.getElementById("company-picker").hidden = false;
    for (const business of businesses) picker.add(new Option(business.org, business.userId));

    const render_team = setup_team(true);
    picker.addEventListener("change", () => render_team(get_profile(picker.value)));
    render_team(businesses[0]);
}
