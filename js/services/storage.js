/**
 * @file storage.js
 * @description Data layer for the LoveBrum Volunteer Hub prototype.
 *
 * This is the only file that reads from or writes to localStorage.
 * All other files (UI, rendering, event handling) must go through the
 * functions exported here and never touch localStorage directly.
 *
 * |========================|
 * |=== Data model below ===|
 * |========================|
 * 
 * (Note. 'lb' stands for 'LoveBrum' in this context)
 * Each collection is stored under its own key (prefixed "lb_") as a JSON
 * array of plain objects. Records link to each other by id only:
 *   lb_users          login accounts: { id, type, email, password, name, createdAt }
 *   lb_volunteers     volunteer profiles, linked by userId
 *   lb_charities      charity profiles, linked by userId
 *   lb_businesses     business profiles, linked by userId
 *   lb_roles          opportunities, linked to a charity by charityId
 *   lb_applications   { id, roleId, volunteerId, status, createdAt }
 *   lb_messages       messages on a role
 *   lb_hours          logged hours, linked to an application
 *   lb_session        { userId } of whoever is logged in
 *   lb_meta           { schemaVersion }
 *
 * Conventions
 *  - Ids are generated with newId() and prefixed by type (u_, r_, a_ ...).
 *  - Timestamps are ISO 8601 strings; format them only when displaying.
 *  - Records are closed or declined via a status field, not deleted.
 *  - Functions return plain data, never HTML.
 *
 * Prototype limitations
 *  - Passwords are stored in plain text and the data lives in the browser,
 *    so this is mainly just for demonstrating the prototype and not secure
 * 
 * @version 1.0.0
 * @author Alexandru Nicolae
**/