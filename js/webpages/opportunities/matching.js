import throw_page_error from "../../core/error_handler.js";
import { can_view_role, get_open_roles, get_profile } from "../../services/storage.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

function fits_schedule(preference, requirement) {
    return preference === "Flexible" || requirement === "Flexible" || preference === requirement;
}

function match_role(role, profile) {
    return {
        skills: !role.skills.length || role.skills.some(skill => profile.skills.includes(skill)),
        cause: profile.causes.includes(role.cause),
        location: role.remote ? profile.remote : role.area === profile.area,
        availability: fits_schedule(profile.window, role.window) && fits_schedule(profile.time, role.time)
    };
}

function public_location(role) {
    if (role.remote) return "Remote";
    if (role.generalOnly) return role.area + " (general area only)";
    return role.address || role.area;
}

export function get_opportunities(user, roles = get_open_roles()) {
    const volunteer = user?.type === "volunteer";
    const profile = volunteer ? get_profile(user.id) : null;
    if (volunteer && !profile) throw_page_error(FILENAME, get_opportunities.name, "Missing volunteer profile");

    const opportunities = [];

    for (const role of roles) {
        if (volunteer && !can_view_role(role, profile)) continue;
        const charity = get_profile(role.charityId);
        if (!charity) continue;

        const schedule = [...new Set([role.time, role.window])];
        const opportunity = {
            ...role, charity, schedule,
            commitment: schedule.join(" · "),
            location: public_location(role),
            area: role.remote ? "Remote" : role.area
        };
        if (volunteer) {
            opportunity.matches = match_role(role, profile);
            opportunity.score = Object.values(opportunity.matches).filter(Boolean).length;
        }
        opportunities.push(opportunity);
    }

    if (volunteer) opportunities.sort((a, b) => b.score - a.score);
    return opportunities;
}
