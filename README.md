[Example README - use this as a guide once project completed]

# Project Name

One or two sentences on what the project is and who it's for.

![Screenshot of the site](assets/images/screenshot.png)

**Live site:** https://example.com *(if deployed)*

## Features

- Responsive layout for mobile and desktop
- Contact form with client-side validation
- Light/dark theme toggle

## Getting Started

No build step or dependencies are needed, but the project must be served over HTTP
(ES modules and `fetch()` don't work when opening files directly).

```bash
git clone https://github.com/your-username/project-name.git
cd project-name
python3 -m http.server 8000
```

Then open http://localhost:8000.

Alternatively, use the VS Code **Live Server** extension and click "Go Live".

## Project Structure

```
project/
├── index.html
├── partials/        # reusable HTML chunks (footer, etc.) loaded via fetch()
├── css/
│   ├── global.css   # variables, reset, base styles
│   ├── layout.css   # header, footer, grid
│   └── components.css
├── js/
│   ├── main.js      # entry point
│   └── modules/     # one file per feature
└── assets/          # images, fonts, icons
```

## Conventions

- **CSS:** BEM naming, design tokens as CSS variables in `global.css`, mobile-first
- **JS:** ES modules, one `init` function per feature module, wired up in `main.js`
- **HTML:** semantic elements, one `<h1>` per page

## Browser Support

Tested in the latest versions of Chrome, Firefox, Safari and Edge.

## Deployment

Static hosting works fine: GitHub Pages, Netlify, or Cloudflare Pages.
Point it at the repository root; no build command is needed.

## Credits

- Icons by [Name](https://lovebrum.org.uk/)
- Fonts: Inter via Google Fonts

## License

This project is licensed under the [MIT License](LICENSE).
