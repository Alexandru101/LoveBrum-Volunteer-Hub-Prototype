import { get_profile, update_business } from "../../services/storage.js";
import save from "../../components/save.js";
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
