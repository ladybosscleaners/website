# AGENTS.md — Ladyboss Cleaners production site

Read this first. It is the source of truth for where the live site comes from.

## Where production lives

| What | Value |
|---|---|
| Live site | https://www.ladybosscleaners.com (apex `ladybosscleaners.com` redirects to `www`) |
| Repository | https://github.com/ladybosscleaners/website (public) |
| Production branch | `main` — the only branch allowed to deploy |
| Settings → Pages → Source | **GitHub Actions** (not "Deploy from a branch") |
| Deploy workflow | `.github/workflows/pages.yml` — uploads `public/` and deploys on every push to `main` |
| Custom domain | `www.ladybosscleaners.com` (also in `public/CNAME`; don't delete it) |
| HTTPS | Let's Encrypt via GitHub Pages, "Enforce HTTPS" on, auto-renews |
| Domain registrar + DNS | Spaceship (nameservers `launch1/launch2.spaceship.net`) |

DNS at Spaceship → Advanced DNS (do not change unless moving hosts):

| Host | Type | Value |
|---|---|---|
| @ | A | 185.199.108.153 |
| @ | A | 185.199.109.153 |
| @ | A | 185.199.110.153 |
| @ | A | 185.199.111.153 |
| www | CNAME | ladybosscleaners.github.io |

## Not production (don't publish Ladyboss changes here)

- `zeejay-lab/zeejaylab-website` → `public/ladybosscleaners/` is the **old demo copy** served at
  `zeejaylab.si/ladybosscleaners/` and `creativedev.store/ladybosscleaners/`. Those use the
  `/ladybosscleaners/` URL prefix. Changes there do **not** reach www.ladybosscleaners.com.
- This repo was created from `zeejaylab-website` branch `codex/ladyboss-booking-sync` (Dec 5, 2026)
  with every `/ladybosscleaners/` prefix rewritten to `/` and canonical URLs pointed at
  `https://www.ladybosscleaners.com/`.

## Repo layout

```
public/                     ← the whole website; Pages serves this folder as the site root
  index.html, style.css, app.js
  Assets/                   logo, logo video, comparison images, two PDF guides (keep filenames)
  services/, service/<name>/
  cleaning-service-<city>/  14 city pages
  contacts/, careers/, faq/, privacy-policy/, terms-and-conditions/
  CNAME
.github/workflows/pages.yml
README.md
AGENTS.md
```

## Rules for changes

- **All URLs are root-relative** (`/style.css`, `/contacts/`, `/Assets/...`). Never add a
  `/ladybosscleaners/` prefix. When porting files from `zeejaylab-website`, rewrite:
  - `https://zeejaylab.si/ladybosscleaners/` → `https://www.ladybosscleaners.com/`
  - `https://www.creativedev.store/ladybosscleaners/` → `https://www.ladybosscleaners.com/`
  - `/ladybosscleaners/` → `/`
- New pages go in `public/<slug>/index.html` so they're served at `/<slug>/`.
- Static hosting only: no server code, no Python, no Node at runtime, no secrets in the repo
  (it's public). Any form submission or review intake needs an external service.
- Work on a branch and open a PR into `main`; merging deploys. Pushing straight to `main`
  deploys immediately.

## Verify before and after deploying

Local preview:

```
python -m http.server 8000 --directory public
```

Then open http://localhost:8000/ and check the console and network for 404s.

After merging to `main`:

1. The **Actions** tab shows "Deploy to GitHub Pages" succeeded (about 1 minute).
2. `https://www.ladybosscleaners.com/<new-path>/` returns 200, and assets have no 404s.
3. The homepage, `/contacts/`, `/careers/`, `/services/`, and one city page still load.

## Current state of features

- **Booking forms** (homepage, contacts, service and city pages): client-side validation only;
  they show a "Demo request preview…" message. No backend is connected.
- **Careers** (`/careers/`): listings are read from Supabase `job_listings`.
  Text applications are submitted to the private `job_applications` table.
- **Reviews**: the nav "Reviews" link goes to the homepage section `/#reviews`.
- **Testimonials** (`/testimonials/`): Supabase stores submissions as pending
  and returns only approved, consented reviews to website visitors.
- **Supabase schema**: `supabase/migrations/001_live_content.sql` provisions the
  tables and their public permissions. Only the publishable key is used on the site.

- **Review photos**: customers may attach up to 6 photos (private bucket
  `review-submissions`). They appear on `/testimonials/` only after an admin clicks
  "Show photos on website" (copied to `testimonial-photos/customer/`, listed in `photos`).
- **Migrations applied to production** (run in the Supabase SQL Editor, in order):
  001 (this repo), 002 (admin-platform repo), 003 admin RLS, 004 optional email on
  admin reviews, 005 review photos, 006 optional review profile photo. Example job status was retired; all 4 roles are Open.

## Status and test checklist (as of 2026-12-09)

Built, deployed and partly verified. Still to test with the admin signed in:
1. Sign in at /admin/ with ladybosscleaners@outlook.com (email only, no username).
2. Add Testimonial with a photo: crop dialog (shapes, zoom, rotate), Publish with blank email.
3. Testimonials: "ZZ Test Review DELETE" has 2 test photos. Show photos on website,
   Approve & Publish, check /testimonials/ gallery + lightbox, Hide photos, then Delete it.
4. Job listings: Edit opens inside that job's card; save; View Applications (Mark Filled removed).
5. Job applications: submit one on /careers/, then view/status/notes/delete in admin.
6. Website Content and Media pages: create/edit/delete, upload/delete an image.
7. Forgot password email: link should open /admin/login/ "Choose a New Password".

Open items: Supabase Site URL is still http://localhost:3000 (change to
https://www.ladybosscleaners.com); admin-platform PR #3 (Render) can be closed;
domain auto-renew is off (expires 2027-12-06); a stray 8px test file sits in
`review-submissions/pending/`.

## Admin portal

- Source in `admin/` (Next.js, `output: "export"`, `basePath: "/admin"`); the Pages workflow builds it and copies `admin/out/` to `/admin/` in the deployed site. Never commit `admin/out/`.
- No backend and no secret key. `admin/src/lib/api.ts` replaces the old FastAPI routes with supabase-js calls; access is enforced only by `supabase/migrations/003_admin_rls.sql` (`ladyboss_is_admin()` = active `admin_profiles` row). Any new table the admin edits needs matching RLS policies there.
- Never put the Supabase secret/service key in this repo or in the browser.
- The `ladybosscleaners/admin-platform` repo (ladyboss-admin + ladyboss-api) is superseded by this for hosting; it stays as reference.

## Email

`ladybosscleaners300@gmail.com` is the site contact address. `ladybosscleaners@outlook.com` is the Supabase admin sign-in account. The booking and careers forms do not send email.

## Access

- GitHub org `ladybosscleaners`: owners are `zohaib-javd` and `Sharmeen-Fatima`.
- Client handover: add the client as an org owner and transfer the Spaceship domain.
