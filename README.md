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

In Supabase Table Editor, open `testimonials` and verify the pending submission
came from a customer. Confirm permission to publish, enter the customer's first
name and last initial in `display_name`, and change `status` to `approved`.

With separate permission to publish a customer's photo, add the image to
`public/testimonials/photos/` and set `photo_consent: true` and `image_path` to
its URL (for example, `/testimonials/photos/customer-photo.webp`). Use a JPG,
PNG, or WebP with a filename made of letters, numbers, underscores, or hyphens.
Keep pending reviews, contact information, consent records, and unapproved
photos out of the public repository.

## Hiring

Manage the Careers listings in Supabase's `job_listings` table. Use `draft`
for unpublished roles, `example` for example roles, and `open` for active
vacancies. General and role-specific applications appear in the private
`job_applications` table. The online form accepts text applications.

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

- Booking forms are client-side previews. Review and career submissions are stored in Supabase and do not send email notifications.
- The site links to ladybosscleaners@outlook.com for direct email enquiries.
