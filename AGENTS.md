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
- **Careers** (`/careers/`): 4 roles from `careers/jobs.json`; the application form is
  intentionally not submitted anywhere yet.
- **Reviews**: the nav "Reviews" link goes to the homepage section `/#reviews`.
- **Testimonials (`/testimonials/`)**: **not built or deployed anywhere yet**, so it returns 404.
  It isn't in this repo, in any branch of `zeejaylab-website`, or on creativedev.store. Earlier
  work existed only locally (`testimonials/index.html` expecting `./testimonials.js`, plus a
  local Python review flow in `serve_local.py` / `testimonials_local.py`). Python can't run on
  GitHub Pages. To ship it:
  1. Add `public/testimonials/index.html` and `public/testimonials/testimonials.js` with
     root-relative paths.
  2. Display: render approved reviews from a static file such as
     `public/testimonials/reviews.json`, which is edited by PR.
  3. Submissions (optional): post to an external form service (Formspree, Web3Forms or similar)
     and moderate manually; never auto-publish user input. Don't put API secrets in this repo.
  4. If needed, link it from the nav in `public/app.js`, the same way `/careers/` is injected.

## Email

`info@ladybosscleaners.com` is linked on the site, but no mailbox or MX records exist yet.
Set up Spacemail (or another provider) at Spaceship before relying on it.

## Access

- GitHub org `ladybosscleaners`: owners are `zohaib-javd` and `Sharmeen-Fatima`.
- Client handover: add the client as an org owner and transfer the Spaceship domain.
