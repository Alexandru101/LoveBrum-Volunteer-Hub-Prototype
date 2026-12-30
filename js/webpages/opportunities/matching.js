import { can_view_role, get_open_roles, get_profile } from "../../services/storage.js";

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

export function get_opportunities(profile) {
    const opportunities = [];

    for (const role of get_open_roles()) {
        if (!can_view_role(role, profile)) continue;
        const charity = get_profile(role.charityId);
        if (!charity) continue;

        const matches = match_role(role, profile);
        const schedule = [...new Set([role.time, role.window])];
        opportunities.push({
            ...role, charity, matches, schedule,
            score: Object.values(matches).filter(Boolean).length,
            commitment: schedule.join(" · "),
            location: public_location(role),
            area: role.remote ? "Remote" : role.area
        });
    }

    return opportunities.sort((a, b) => b.score - a.score);
}
