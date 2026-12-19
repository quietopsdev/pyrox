# Pyrox website

Static website for Pyrox (fire glass & panic exit systems), a Carl Fitch enterprise.
Content, photos and specifications come from the Pyrox "Fire Glass & Panic Exit System" brochure.

## Structure

```
frontend/
  index.html        page shell (header, menu, search, footer)
  css/style.css     all styles
  js/data.js        product catalogue: categories, specs, hardware, services
  js/app.js         routing (#steel-fire-doors, #about, #contact …), carousels, enquiry list
  assets/           logos, favicon mark and product photos
```

No build step: plain HTML, CSS and JavaScript.

## Run locally

```
cd frontend
python -m http.server 5178
```

Then open http://localhost:5178

## Deploy on Vercel

1. Push this repository to GitHub.
2. In Vercel: Add New → Project → import the repository.
3. Set **Root Directory** to `frontend`, Framework Preset **Other**, no build command.
4. Deploy.

## Not connected yet

- The quote form builds a summary for visitors to copy; it does not send email.
- The newsletter form only shows a thank-you message.
