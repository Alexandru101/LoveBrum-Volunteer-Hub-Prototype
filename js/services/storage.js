/**
 * @file storage.js
 * Browser storage for the LoveBrum Volunteer Hub prototype.
 * Use the exported functions to access data from the UI.
 *
 * Each collection is a JSON array stored under an lb_ key.
 * Profiles link to accounts through userId. Roles link to charities,
 * applications link volunteers to roles, and hours link to applications.
 * The session and schema metadata are stored separately as objects.
 * Creation timestamps use ISO 8601 UTC strings.
 *
 * Demo only. Passwords are stored in plain text. Use fictional credentials.
 *
 * @version 1.0.0
 * @author Alexandru Nicolae
 */

import throw_page_error, { report_page_error } from "../core/error_handler.js";

const FILENAME = new URL(import.meta.url).pathname.split("/").pop();

const PREFIX = "lb_";
const SCHEMA_VERSION = 1;
const COLLECTIONS = [
  "users", "volunteers", "charities", "businesses",
  "roles", "applications", "messages", "hours", "goods", "manual_requests"
];

// Admin accounts have no separate profile.
const PROFILE_KEY = {
  volunteer: "volunteers",
  charity: "charities",
  business: "businesses"
};

function read(key, fallback = []) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;

    const value = JSON.parse(raw);
    if (COLLECTIONS.includes(key) && !Array.isArray(value)) {
      throw_page_error(FILENAME, read.name, `Expected a list in ${PREFIX + key}`);
    }
    return value;
  } catch (error) {
    // JSON parser errors can include fragments of private account data.
    if (error instanceof SyntaxError) throw_page_error(FILENAME, read.name, `Invalid JSON in ${PREFIX + key}`);
    throw_page_error(FILENAME, read.name, `Could not read ${PREFIX + key}`, error);
  }
}

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (error) {
    throw_page_error(FILENAME, write.name, `Could not save ${PREFIX + key}`, error);
  }
}

function set_status(key, id, status, missing_message) {
  const records = read(key);
  const record = records.find(item => item.id === id);
  if (!record) return { ok: false, error: missing_message };

  record.status = status;
  write(key, records);
  return { ok: true };
}

// localStorage cannot save related collections in a single transaction.
function write_collections(collections) {
  const saved = [];
  try {
    for (const [key, value] of Object.entries(collections)) {
      const previous = read(key);
      write(key, value);
      saved.push([key, previous]);
    }
  } catch (error) {
    const failures = [error];
    for (const [key, previous] of saved.reverse()) {
      try {
        write(key, previous);
      } catch (rollback_error) {
        failures.push(rollback_error);
      }
    }
    if (failures.length > 1) {
      throw_page_error(FILENAME, write_collections.name, "Could not restore all changes", new AggregateError(failures));
    }
    throw error;
  }
}

function generate_new_id(prefix) {
  if (typeof globalThis.crypto?.randomUUID !== "function") {
    throw_page_error(FILENAME, generate_new_id.name, "crypto.randomUUID is unavailable in this browser context");
  }
  return `${prefix}_${crypto.randomUUID()}`;
}

function get_current_time() {
  return new Date().toISOString();
}

function normalize_email(email = "") {
  return email.trim().toLowerCase();
}

/** Replace saved data with demo records and sign out the current user. */
export function reset_storage() {
  const seed = create_seed_data();
  COLLECTIONS.forEach(collection => write(collection, seed[collection] ?? []));

  logout();
  write("site_views", 0);
  write("meta", { schema_version: SCHEMA_VERSION });
}

export function setup_storage() {
  const meta = read("meta", { schema_version: 0 });
  if (!Number.isSafeInteger(meta?.schema_version) || meta.schema_version < 0) {
    throw_page_error(FILENAME, setup_storage.name, "Invalid storage version");
  }
  if (meta.schema_version !== SCHEMA_VERSION) {
    reset_storage();
  }
}

export function create_account(user, profile = {}) {
  if (!Object.hasOwn(PROFILE_KEY, user.type)) {
    return { ok: false, error: "Invalid account type" };
  }

  const email = normalize_email(user.email);
  const name = user.name?.trim();
  if (!email || !name || !user.password) {
    return { ok: false, error: "Name, email and password are required" };
  }

  const users = read("users");
  if (users.some(existing => existing.email === email)) {
    return { ok: false, error: "This email is already registered" };
  }

  const key = PROFILE_KEY[user.type];
  const profiles = read(key);
  if (user.type === "business") {
    const error = business_name_error(profile.org, profiles);
    if (error) return { ok: false, error };
  }

  const user_id = generate_new_id("users");
  const account = {
    id: user_id,
    type: user.type,
    email,
    password: user.password,
    name,
    createdAt: get_current_time()
  };

  // Assign userId last so form data cannot change the profile owner.
  const record = { ...profile, userId: user_id };
  if (user.type === "volunteer") record.employerId = find_employer_id(record.employer);
  write_collections({ [key]: [...profiles, record], users: [...users, account] });

  return { ok: true, user_id };
}

export function update_profile(user_id, changes, account = {}) {
  const users = read("users");
  const user = users.find(record => record.id === user_id);
  if (!user) return { ok: false, error: "Account not found" };
  if (user.type === "business") return update_business(user_id, changes);

  const name = (account.name ?? user.name).trim();
  const email = normalize_email(account.email ?? user.email);
  if (!name || !email) return { ok: false, error: "Name and email are required" };

  if (users.some(existing => existing.id !== user_id && existing.email === email)) {
    return { ok: false, error: "This email is already registered" };
  }

  const key = PROFILE_KEY[user.type];
  if (!key) return { ok: false, error: "This account has no profile" };

  const profiles = read(key);
  const profile = profiles.find(record => record.userId === user_id);
  if (!profile) return { ok: false, error: "Profile not found" };

  Object.assign(profile, changes, { userId: user_id });
  if (user.type === "volunteer" && "employer" in changes) {
    profile.employerId = find_employer_id(changes.employer);
  }

  if (user.name === name && user.email === email) {
    write(key, profiles);
  } else {
    Object.assign(user, { name, email });
    write_collections({ [key]: profiles, users });
  }

  return { ok: true };
}

export function get_user(user_id) {
  return read("users").find(user => user.id === user_id) ?? null;
}

export function get_profile(user_id, expected_type) {
  const type = get_user(user_id)?.type;
  const key = PROFILE_KEY[type];
  if (!key || (expected_type && type !== expected_type)) return null;

  const profile = read(key).find(profile => profile.userId === user_id);
  // Older demo records predate the required address field.
  if (profile && user_id === "users_bob") profile.address ||= DEMO_ADDRESS;
  return profile ?? null;
}

export function get_businesses() {
  return read("businesses");
}

function matching_businesses(name, businesses = get_businesses()) {
  const org = name.trim().toLowerCase();
  return businesses.filter(profile => profile.org?.trim().toLowerCase() === org);
}

function business_name_error(name, businesses, user_id) {
  if (!name?.trim()) return "Enter a business name";
  if (matching_businesses(name, businesses).some(profile => profile.userId !== user_id)) {
    return "This business name is already registered";
  }
}

function find_employer_id(name, businesses) {
  if (!name?.trim()) return null;
  const matches = matching_businesses(name, businesses);
  return matches.length === 1 ? matches[0].userId : null;
}

// Older profiles and volunteers who signed up before their employer only have a name.
function team_members(business_id, businesses, volunteers) {
  return volunteers.filter(profile =>
    (profile.employerId ?? find_employer_id(profile.employer, businesses)) === business_id
  );
}

export function get_business_volunteers(business_id) {
  if (get_user(business_id)?.type !== "business") return [];
  return team_members(business_id, get_businesses(), read("volunteers"));
}

export function update_business(user_id, { name, ...changes }) {
  const users = read("users");
  const user = users.find(account => account.id === user_id && account.type === "business");
  const businesses = get_businesses();
  const profile = businesses.find(business => business.userId === user_id);
  if (!user || !profile) return { ok: false, error: "Business profile not found" };

  const org = (changes.org ?? profile.org).trim();
  const error = business_name_error(org, businesses, user_id);
  if (error) return { ok: false, error };
  user.name = (name ?? user.name).trim();
  if (!user.name) return { ok: false, error: "Enter a contact name" };

  const collections = { businesses, users };
  if (org !== profile.org) {
    const volunteers = read("volunteers");
    const team = team_members(user_id, businesses, volunteers);
    for (const volunteer of team) {
      volunteer.employerId = user_id;
      volunteer.employer = org;
    }
    if (team.length) collections.volunteers = volunteers;
  }

  Object.assign(profile, changes, { org, userId: user_id });
  write_collections(collections);
  return { ok: true };
}

export function get_current_user() {
  try {
    const session = read("session", null);
    return session ? get_user(session.userId) : null;
  } catch (error) {
    // Do not keep showing a profile if its session can no longer be checked.
    report_page_error(FILENAME, get_current_user.name, "Could not check the session", error);
    return null;
  }
}

export function login(email, password) {
  const normalized_email = normalize_email(email);
  const user = read("users").find(account =>
    normalize_email(account.email) === normalized_email && account.password === password
  );
  if (!user) return { ok: false, error: "Email and password did not match" };

  write("session", { userId: user.id });
  return { ok: true, user };
}

export function logout() {
  try {
    localStorage.removeItem(PREFIX + "session");
  } catch (error) {
    throw_page_error(FILENAME, logout.name, "Could not remove the session", error);
  }
}

function get_role(role_id) {
  return read("roles").find(role => role.id === role_id) ?? null;
}

// Supply the missing details for demo roles saved before the opportunities page existed.
const EXAMPLE_DETAILS = {
  roles_tabor: {
    address: "Bristol Street, B5 7BE",
    lookingFor: "Warm, reliable communicators who listen without judgement.",
    inItForYou: "A full induction, a supportive team and the chance to help people move away from homelessness.",
    checks: "DBS check arranged by Tabor Living before starting."
  },
  roles_bsn: {
    lookingFor: "Someone who can explain things clearly and enjoys working with websites.",
    inItForYou: "Use your digital skills to support young people in Birmingham."
  }
};

export function get_open_roles() {
  return read("roles")
    .filter(role => role.status === "open")
    .map(role => ({ ...EXAMPLE_DETAILS[role.id], ...role }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function can_view_role(role, profile) {
  if (!role || !profile) return false;
  const suitable = profile.age >= 18 || role.under18 === true;
  if (!suitable) return false;
  return role.status === "open" || (role.status === "closed" && has_applied(role.id, profile.userId));
}

export function get_featured_roles(limit = 2) {
  return get_open_roles()
    .filter(role => role.featured)
    .slice(0, Math.max(0, limit));
}

/** Use the charity's current profile so edits appear on existing roles. */
export function get_role_with_charity(role_id) {
  const role = get_role(role_id);
  if (!role) return null;

  return { ...EXAMPLE_DETAILS[role.id], ...role, charity: get_profile(role.charityId) };
}

/** Include closed roles so their applications and hours remain accessible. */
export function get_roles_by_charity(charity_id) {
  return read("roles").filter(role => role.charityId === charity_id);
}

function get_charity_role_ids(charity_id) {
  return new Set(get_roles_by_charity(charity_id).map(role => role.id));
}

export function add_role(charity_id, role) {
  if (get_user(charity_id)?.type !== "charity") {
    return { ok: false, error: "A charity account is required to post a role" };
  }

  const title = role.title?.trim();
  if (!title) return { ok: false, error: "Enter a role title" };

  const roles = read("roles");
  const role_id = generate_new_id("roles");

  // Assign the ID and owner after the form fields to prevent accidental changes.
  roles.push({
    ...role,
    id: role_id,
    charityId: charity_id,
    title,
    status: "open",
    featured: role.featured === true,
    createdAt: get_current_time()
  });

  write("roles", roles);
  return { ok: true, role_id };
}

export function close_role(role_id) {
  return set_status("roles", role_id, "closed", "Role not found");
}

export function has_applied(role_id, volunteer_id, applications = get_all_applications()) {
  return applications.some(application =>
    application.roleId === role_id && application.volunteerId === volunteer_id
  );
}

export function get_all_applications() {
  return read("applications");
}

export function get_applications_for_role(role_id) {
  return get_all_applications().filter(application => application.roleId === role_id);
}

export function get_applications_for_volunteer(volunteer_id) {
  return get_all_applications().filter(application => application.volunteerId === volunteer_id);
}

export function apply_to_role(role_id, volunteer_id) {
  const volunteer = get_profile(volunteer_id, "volunteer");
  if (!volunteer) return { ok: false, error: "A volunteer account is required to apply" };

  const applications = get_all_applications();
  if (has_applied(role_id, volunteer_id, applications)) {
    return { ok: false, error: "You have already applied" };
  }

  const role = get_role(role_id);
  if (role?.status !== "open" || !can_view_role(role, volunteer)) {
    return { ok: false, error: "This role is no longer available to you." };
  }

  const application_id = generate_new_id("applications");
  applications.push({
    id: application_id,
    roleId: role_id,
    volunteerId: volunteer_id,
    status: "pending",
    createdAt: get_current_time()
  });

  write("applications", applications);
  return { ok: true, application_id };
}

export function set_application_status(application_id, status) {
  if (!["pending", "accepted", "declined"].includes(status)) {
    return { ok: false, error: "Invalid application status" };
  }

  return set_status("applications", application_id, status, "Application not found");
}

/** A conversation can start before the volunteer applies for the role. */
export function get_messages(role_id, volunteer_id) {
  return read("messages")
    .filter(message => message.roleId === role_id && message.volunteerId === volunteer_id)
    .sort((a, b) => a.sentAt.localeCompare(b.sentAt));
}

export function get_messages_for_charity(charity_id) {
  const role_ids = get_charity_role_ids(charity_id);
  return get_all_messages().filter(message => role_ids.has(message.roleId));
}

export function send_message(role_id, volunteer_id, sender_id, text) {
  const message = text?.trim();
  if (!message) return { ok: false, error: "Message is empty" };

  const role = get_role(role_id);
  if (!role) return { ok: false, error: "Role not found" };
  const volunteer = get_profile(volunteer_id, "volunteer");
  if (!volunteer) return { ok: false, error: "Volunteer not found" };
  if (sender_id !== volunteer_id && sender_id !== role.charityId) {
    return { ok: false, error: "The sender is not part of this conversation" };
  }
  if (!can_view_role(role, volunteer)) {
    return { ok: false, error: "This role is no longer available to you." };
  }

  const messages = read("messages");
  if (sender_id === role.charityId && !has_applied(role_id, volunteer_id)) {
    const contacted = messages.some(entry => entry.roleId === role_id && entry.senderId === volunteer_id);
    if (!contacted) return { ok: false, error: "The volunteer must make first contact." };
  }

  messages.push({
    id: generate_new_id("messages"),
    roleId: role_id,
    volunteerId: volunteer_id,
    senderId: sender_id,
    text: message,
    sentAt: get_current_time()
  });

  write("messages", messages);
  return { ok: true };
}

function get_hours_for_applications(applications) {
  const application_ids = new Set(applications.map(application => application.id));
  return read("hours").filter(entry => application_ids.has(entry.applicationId));
}

export function get_hours_for_volunteer(volunteer_id) {
  return get_hours_for_applications(get_applications_for_volunteer(volunteer_id));
}

export function get_hours_for_charity(charity_id) {
  const role_ids = get_charity_role_ids(charity_id);
  const applications = get_all_applications().filter(application => role_ids.has(application.roleId));
  return get_hours_for_applications(applications);
}

export function sum_hours(entries, status = "approved") {
  return entries
    .filter(entry => entry.status === status)
    .reduce((total, entry) => total + entry.hours, 0);
}

export function local_date() {
  const today = new Date();
  return new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function log_hours(application_id, date, hours, note = "") {
  const duration = typeof hours === "string" ? Number(hours) : hours;
  const valid_duration = Number.isFinite(duration) && duration >= 0.25 && duration <= 12;
  if (!valid_duration || !Number.isInteger(duration * 4)) {
    return { ok: false, error: "Enter 0.25 to 12 hours in 15-minute increments" };
  }

  // JavaScript can roll invalid dates into the next month.
  const shift_date = new Date(date);
  if (Number.isNaN(shift_date.getTime()) || shift_date.toISOString().slice(0, 10) !== date) {
    return { ok: false, error: "Enter a valid date in YYYY-MM-DD format" };
  }
  if (date > local_date()) return { ok: false, error: "You can only log hours you have completed." };

  const application = get_all_applications().find(record => record.id === application_id);
  if (application?.status !== "accepted") {
    return { ok: false, error: "You can log hours once the charity accepts your application." };
  }
  if (!can_view_role(get_role(application.roleId), get_profile(application.volunteerId))) {
    return { ok: false, error: "This role is no longer available to you." };
  }

  const entries = read("hours");
  entries.push({
    id: generate_new_id("hours"),
    applicationId: application_id,
    date,
    hours: duration,
    note: note.trim(),
    status: "pending",
    createdAt: get_current_time()
  });

  write("hours", entries);
  return { ok: true };
}

export function approve_hours(hours_id) {
  return set_status("hours", hours_id, "approved", "Hours entry not found");
}

/** Include claimed items so donors can see which charity claimed them. */
export function get_goods() {
  return read("goods");
}

export function add_good(donor_id, item, area) {
  if (get_user(donor_id)?.type !== "business") {
    return { ok: false, error: "A business account is required to list goods" };
  }

  const description = item?.trim();
  const collection_area = area?.trim();
  if (!description || !collection_area) {
    return { ok: false, error: "Enter an item description and collection area" };
  }

  const goods = get_goods();
  goods.unshift({
    id: generate_new_id("goods"),
    donorId: donor_id,
    item: description,
    area: collection_area,
    claimedBy: null,
    createdAt: get_current_time()
  });

  write("goods", goods);
  return { ok: true };
}

export function claim_good(good_id, charity_id) {
  if (get_user(charity_id)?.type !== "charity") {
    return { ok: false, error: "A charity account is required to claim goods" };
  }

  const goods = get_goods();
  const good = goods.find(item => item.id === good_id);
  if (!good || good.claimedBy) return { ok: false, error: "Item is not available" };

  good.claimedBy = charity_id;
  write("goods", goods);
  return { ok: true };
}

export function add_manual_request(volunteer_id, text) {
  if (get_user(volunteer_id)?.type !== "volunteer") {
    return { ok: false, error: "A volunteer account is required to request a manual search" };
  }

  const message = text?.trim();
  if (!message) return { ok: false, error: "Enter a search request" };

  const requests = get_manual_requests();
  requests.unshift({
    id: generate_new_id("manual_requests"),
    volunteerId: volunteer_id,
    text: message,
    createdAt: get_current_time()
  });

  write("manual_requests", requests);
  return { ok: true };
}

export function get_manual_requests() {
  return read("manual_requests");
}

function get_site_views() {
  try {
    const views = read("site_views", 0);
    if (!Number.isSafeInteger(views) || views < 0) {
      throw_page_error(FILENAME, get_site_views.name, "Invalid page view count");
    }
    return views;
  } catch (error) {
    console.warn(error);
    return null;
  }
}

/** Count simulated site views on this device. */
export function increment_site_views() {
  const views = get_site_views();
  if (views === null) return;

  try {
    write("site_views", views + 1);
  } catch (error) {
    console.warn("Could not count this page view.", error);
  }
}

export function get_admin_stats() {
  const users = read("users");

  return {
    volunteers: users.filter(user => user.type === "volunteer").length,
    charities: users.filter(user => user.type === "charity").length,
    matches: get_all_applications().filter(application => application.status === "accepted").length,
    approved_hours: sum_hours(read("hours")),
    site_views: get_site_views() ?? 0,
    messages: read("messages").length
  };
}

/** Show the newest messages first for safeguarding reviews. */
export function get_all_messages() {
  return read("messages").sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

const DEMO_ADDRESS = "Example House, Edgbaston, B15 2TT";

function create_seed_data() {
    return {
        users: [
            { id: "users_admin", type: "admin",     email: "admin@example.com",    password: "demo", name: "LoveBrum Team", createdAt: "2026-11-01T09:00:00.000Z" },
            { id: "users_bob",   type: "volunteer", email: "bob@example.com",      password: "demo", name: "Bob Ross",      createdAt: "2026-11-01T09:05:00.000Z" },
            { id: "users_tabor", type: "charity",   email: "tabor@example.com",    password: "demo", name: "Sharon Fear",   createdAt: "2026-11-01T09:10:00.000Z" },
            { id: "users_bsn",   type: "charity",   email: "bsn@example.com",      password: "demo", name: "BSN Team",      createdAt: "2026-11-01T09:15:00.000Z" },
            { id: "users_biz",   type: "business",  email: "business@example.com", password: "demo", name: "Jo Whitfield",  createdAt: "2026-11-02T10:00:00.000Z" }
        ],

        volunteers: [
            {
                userId: "users_bob", age: 26, area: "Edgbaston", remote: true, address: DEMO_ADDRESS,
                skills: ["Web development", "Social media", "Befriending and support"],
                causes: ["Serious Crime", "People in Crisis"],
                window: "Weekday evenings", time: "1-3 hours a week",
                dbs: "No DBS", employer: "Midlands Mutual"
            }
        ],

        charities: [
            {
                userId: "users_tabor",
                org: "Tabor Living",
                area: "Central Birmingham",
                contact: "hello@taborliving.example",
                mission: "Safe accommodation and support for people at risk of homelessness",
                consent: true,
                status: "approved"
            },
            {
                userId: "users_bsn",
                org: "Birmingham Says No",
                area: "Central Birmingham",
                contact: "hello@birminghamsaysno.example",
                mission: "Knife crime prevention charity educating and mentoring young people",
                consent: true,
                status: "approved"
            }
        ],

        businesses: [
            {
                userId: "users_biz",
                org: "Midlands Mutual",
                employees: 120,
                contact: "community@midlandsmutual.example",
                interests: "Skills mentoring and surplus equipment"
            }
        ],

        roles: [
            {
                id: "roles_tabor", charityId: "users_tabor", status: "open", featured: true, createdAt: "2026-11-05T09:00:00.000Z",
                title: "Accommodation & Crisis Support Volunteer",
                cause: "People in Crisis", area: "Central Birmingham", remote: false,
                window: "Flexible", time: "1-3 hours a week",
                skills: ["Befriending and support", "Kitchen and catering"],
                needed: 4, under18: false,
                description: "Support Tabor Living's emergency accommodation project",
                duties: ["Welcoming residents", "Assisting with meals", "Offering encouraging conversation"]
            },
            {
                id: "roles_bsn", charityId: "users_bsn", status: "open", featured: true, createdAt: "2026-11-06T09:00:00.000Z",
                title: "Website & Youth Outreach Digital Volunteer",
                cause: "Serious Crime", area: "Central Birmingham", remote: true,
                window: "Flexible", time: "Flexible",
                skills: ["Web development", "Social media"],
                needed: 1, under18: true,
                description: "Keep the Birmingham Says No website clear and up to date",
                duties: ["Updating website content", "Routine maintenance", "Improving mobile usability"]
            }
        ],

        applications: [
            { id: "applications_1", roleId: "roles_tabor", volunteerId: "users_bob", status: "accepted", createdAt: "2026-11-10T18:10:00.000Z" }
        ],

        messages: [
            { id: "messages_1", roleId: "roles_tabor", volunteerId: "users_bob", senderId: "users_bob",   text: "Hi team, I can help on weekday evenings.",                  sentAt: "2026-11-10T18:15:00.000Z" },
            { id: "messages_2", roleId: "roles_tabor", volunteerId: "users_bob", senderId: "users_tabor", text: "Thanks Bob! We'll send over the induction details soon.", sentAt: "2026-11-11T10:05:00.000Z" }
        ],

        hours: [
            { id: "hours_1", applicationId: "applications_1", date: "2026-11-18", hours: 3,   note: "Helped serve the evening meal",   status: "approved", createdAt: "2026-11-18T20:00:00.000Z" },
            { id: "hours_2", applicationId: "applications_1", date: "2026-12-01", hours: 1.5, note: "Welcomed residents and tidied communal space", status: "pending",  createdAt: "2026-12-01T20:00:00.000Z" }
        ],

        goods: [
            { id: "goods_1", donorId: "users_biz", item: "6 ergonomic desk chairs and 2 meeting tables", area: "Central Birmingham", claimedBy: null, createdAt: "2026-11-12T09:00:00.000Z" }
        ]
    };
};
