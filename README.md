# Ladyboss Cleaners website

Static site for https://www.ladybosscleaners.com, hosted on GitHub Pages.

- `public/` – the site (HTML, CSS, JS, images, PDFs). Edit files here.
- `public/CNAME` – the custom domain. Don't delete it.
- `.github/workflows/pages.yml` – deploys `public/` on every push to `main`.

## Making changes

1. Edit files in `public/`.
2. Commit and push to `main` (or merge a pull request into `main`).
3. The site updates in about a minute. Progress shows under the repo's **Actions** tab.

Local preview: `python -m http.server 8000 --directory public`, then open http://localhost:8000/

## Domain

`ladybosscleaners.com` is registered at Spaceship. DNS (Spaceship → Advanced DNS):

| Host | Type  | Value                      |
|------|-------|----------------------------|
| @    | A     | 185.199.108.153            |
| @    | A     | 185.199.109.153            |
| @    | A     | 185.199.110.153            |
| @    | A     | 185.199.111.153            |
| www  | CNAME | ladybosscleaners.github.io |

GitHub Pages redirects `ladybosscleaners.com` to `www.ladybosscleaners.com` and provides HTTPS.

## Notes

- Booking forms and the careers form are client-side only; no backend sends emails yet.
- Leads go to info@ladybosscleaners.com (needs a mailbox, e.g. Spacemail).
