# Ladyboss Cleaners website

Static site for https://www.ladybosscleaners.com, served by a Cloudflare Worker.

- `public/` – the site (HTML, CSS, JS, images, PDFs). Edit files here.
- `worker.js` – redirects `ladybosscleaners.com` to `www.ladybosscleaners.com`, then serves `public/`.
- `wrangler.jsonc` – Cloudflare Worker settings.

## Deploying

Pushing to `main` deploys automatically (Cloudflare Workers Builds).

Manual deploy: `npx wrangler deploy`
Local preview: `npx wrangler dev`

## Notes

- Booking forms and the careers form are client-side only; no backend sends emails yet.
- Leads go to info@ladybosscleaners.com.
