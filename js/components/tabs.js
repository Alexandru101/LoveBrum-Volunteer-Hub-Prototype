export default function setup_tabs(container) {
    const tabs = container.querySelectorAll(".tabs button");
    for (const tab of tabs) {
        tab.addEventListener("click", () => {
            for (const button of tabs) {
                button.setAttribute("aria-pressed", button === tab);
                document.getElementById(button.getAttribute("aria-controls")).hidden = button !== tab;
            }
        });
    }
}
