# LoveBrum Volunteer Hub

The LoveBrum Volunteer Hub helps people in Birmingham find volunteering roles that fit their skills, interests, location and availability. Local charities can recruit volunteers and approve their hours. Businesses can track team participation and offer surplus goods to charities.

**Hosted prototype** · [https://example.com/url](https://example.com/url)

> **Use fictional details only.** This prototype stores accounts, plain-text passwords, messages and activity in the browser’s `localStorage`. Use a password you don’t use elsewhere. Data stays in the same browser profile on the same site.

## Explore the demo

Open **Sign in / Join** and choose an account under **Explore with a demo account**. No registration or password is needed for the demo accounts.

| Account | What you can try |
| --- | --- |
| Volunteer | Edit your preferences, compare role matches, message a charity, apply and log hours. Request a manual search if you can’t find a suitable role. |
| Charity (Tabor Living) | Publish roles, review applicants, reply to messages, approve hours and claim donated goods. |
| Corporate / Business | View individual and combined hours for Midlands Mutual, share roles with colleagues and list surplus goods. |
| LoveBrum Admin | Review applications, messages, manual search requests and local page views. Export team hours as a CSV file. |

### Follow an hours approval across accounts

Start with the original demo data. Sign out between steps and use the same browser throughout.

1. Select **Volunteer** and open **My hours & applications**. Bob Ross has 3 approved hours and 1.5 hours awaiting approval.
2. Select **Charity (Tabor Living)** and open **Hours & messages**. Choose **Approve hours** for Bob’s pending entry.
3. Select **Corporate / Business** and open **Team hours**. Midlands Mutual’s approved total should now be **4.5 hours**.
4. Select **LoveBrum Admin** and open **Team reports**. Choose Midlands Mutual to check the same total.

To start again, select **Clear my saved data** in the footer. This immediately resets all accounts and activity for this site in the current browser and restores the demo records.

## Run locally

The site uses HTML, CSS and vanilla JavaScript. There are no packages to install or build steps. Serve the project over HTTP so the browser can load ES modules and shared HTML components.

With Git and Python 3 installed, run the following commands.

```bash
git clone https://github.com/Alexandru101/LoveBrum-Volunteer-Hub-Prototype.git
cd LoveBrum-Volunteer-Hub-Prototype
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). Press `Ctrl+C` in the terminal to stop the server.

Alternatively, open the project folder in VS Code and use **Go Live** with the Live Server extension.

## Matching and privacy

- Each volunteer role can match up to four preferences — skills, cause, location and availability. Availability considers both the time commitment and the time of day or week.
- Volunteers under 18 only see roles marked as suitable for under-18s or work experience.
- Volunteers can ask questions before applying. The charity sees the volunteer’s name and email once they apply. LoveBrum admins can review platform messages.
- Volunteers report their own DBS status and qualifications. Each charity is responsible for checking them.
- Volunteer registration and home address changes require an internet connection. Only the postcode is sent to [Postcodes.io](https://postcodes.io/) for lookup. The prototype does not verify residence or email ownership.

## Project structure

```text
├── index.html             Homepage and featured opportunities
├── registration.html      Registration, sign-in and demo accounts
├── opportunities.html     Role matching, applications and goods exchange
├── profile.html           Dashboards for all four account types
├── assets/                Icons, fonts, logos and photographs
├── components/            Shared HTML fragments
├── css/
│   ├── global.css         Shared styles and brand colours
│   ├── components/        Shared component styles
│   └── pages/             Page-specific styles
└── js/
    ├── main.js            Application entry point
    ├── core/              Page routing and error handling
    ├── components/        Reusable interface behaviour
    ├── services/          Browser storage and demo data
    └── webpages/          Page entry points and feature modules
```

Each page exports a default `main()` function. The [page router](js/core/page_router.js) loads the matching module after [js/main.js](js/main.js) sets up storage, navigation and the footer. Page modules access saved data through [storage.js](js/services/storage.js).

## Deployment

Publish the repository root on an HTTPS static host such as Cloudflare Pages. Leave the build command empty. The site uses root-relative paths, so serve it at the domain root.

Hosting the prototype lets people try their own copy of the demo. A live service would need server-side authentication, access controls and shared storage before it could accept real volunteer data.

## Credits and licence

The prototype uses [LoveBrum](https://lovebrum.org.uk/) branding, photography and the MARTIN Regular heading font. The project code is licensed under the [MIT Licence](LICENSE).
