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

## Publishing a testimonial

Verify that the review came from a customer and get their permission to publish
the review and display name. Add an entry to `public/testimonials/reviews.json`
in a pull request with `approved: true`, `name`, `service`, `text`, and an
integer `rating` from 1 to 5.

With separate permission to publish a customer's photo, add the image to
`public/testimonials/photos/` and set `photoConsent: true` and `photo` to
its URL (for example, `/testimonials/photos/customer-photo.webp`). Use a JPG,
PNG, or WebP with a filename made of letters, numbers, underscores, or hyphens.
Keep pending reviews, contact information, consent records, and unapproved
photos out of the public repository.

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
- The site links to ladybosscleaners@outlook.com for direct email enquiries.
