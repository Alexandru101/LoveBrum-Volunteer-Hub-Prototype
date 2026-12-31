import setup_prefooter from "../../components/prefooter.js";

import { get_current_user, get_featured_roles } from "../../services/storage.js";
import { get_opportunities } from "../opportunities/matching.js";

function show_featured_roles() {
  const user = get_current_user();
  const roles = get_opportunities(user, get_featured_roles());
  const container = document.getElementById("opportunities-container");
  const template = document.getElementById("opportunity-template");
  container.closest("section").hidden = !roles.length;
  container.replaceChildren();

  for (const role of roles) {
    const card = template.content.firstElementChild.cloneNode(true);
    card.querySelector(".opportunity-title").textContent = role.charity.org;
    card.querySelector(".opportunity-heading").textContent = role.title;
    card.querySelector(".cause").textContent = role.cause;
    card.querySelector(".location").textContent = role.location;
    card.querySelector(".commitment").textContent = role.commitment;

    const link = card.querySelector("a");
    link.href = "/opportunities.html?role=" + encodeURIComponent(role.id);
    if (user) link.textContent = "View role";
    container.append(card);
  }
};

export default async function main() {
  show_featured_roles();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) show_featured_roles();
  });
  window.addEventListener("storage", (event) => {
    if (["lb_roles", "lb_session", "lb_volunteers", "lb_charities"].includes(event.key)) show_featured_roles();
  });
  await setup_prefooter();
};