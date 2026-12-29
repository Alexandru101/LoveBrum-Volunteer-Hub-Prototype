const OPTIONS = {
    area: ["Central Birmingham", "Digbeth", "Edgbaston", "Handsworth", "Ladywood", "Moseley",
        "Nechells", "Selly Oak", "Sutton Coldfield", "Tyseley", "Solihull", "Bromsgrove", "Tamworth"],
    roleType: ["Either", "Public-facing", "Admin / behind the scenes"],
    skill: ["Accounting", "Marketing", "Social media", "Legal", "Photography", "Web development",
        "Mentoring", "Mental health first aid", "Maintenance", "Decorating", "Kitchen and catering",
        "Befriending and support", "Other"],
    window: ["Weekday daytime", "Weekday evenings", "Weekends", "Flexible"],
    time: ["1-2 hours a month", "3-5 hours a month", "1-3 hours a week", "4+ hours a week", "Flexible"],
    dbs: ["No DBS", "Basic DBS", "Enhanced DBS"]
};

function setup_skills(form, skills) {
    const picker = form.elements.skill;
    const list = form.querySelector(".skills");

    function render() {
        list.replaceChildren();
        for (const skill of skills) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = skill;
            button.setAttribute("aria-label", "Remove " + skill);
            button.addEventListener("click", () => {
                skills.delete(skill);
                picker.dispatchEvent(new Event("input", { bubbles: true }));
                render();
                picker.focus();
            });
            list.append(button);
        }
        for (const option of picker.options) option.disabled = skills.has(option.value);
    }

    picker.addEventListener("change", () => {
        if (picker.value) skills.add(picker.value);
        picker.value = "";
        render();
    });
    form.addEventListener("reset", () => {
        skills.clear();
        render();
    });
    render();
}

export function setup_fields(form, skills) {
    for (const [name, options] of Object.entries(OPTIONS)) {
        const field = form.elements.namedItem(name);
        if (!field) continue;
        for (const option of options) field.add(new Option(option, option));
    }
    if (skills) setup_skills(form, skills);
}

export function save(action, message) {
    try {
        const result = action();
        message.textContent = result.ok ? "" : result.error;
        return result.ok;
    } catch (error) {
        console.error(error);
        message.textContent = "Could not save changes. Check your browser storage settings.";
        return false;
    }
}
