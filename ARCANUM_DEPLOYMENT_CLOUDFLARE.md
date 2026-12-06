# Arcanum 3.5 on Cloudflare Workers + R2

Arcanum's production build is already a Cloudflare-compatible Worker: the
frontend is embedded in `dist/server/index.js`, reference data and the original
PDFs are read from the R2 binding `BOOKS`, and `worker/access.js` gates every
route behind the shared table password. Moving off ChatGPT Sites therefore needs
no application code changes; it needs a Cloudflare account, an R2 bucket, the
three runtime secrets and the data upload described below.

The ChatGPT Sites packaging (`.openai/hosting.json`, `dist/.openai`) is left in
place so the old deployment path keeps working until the switch is complete.

## What is in the repository

| File | Purpose |
| --- | --- |
| `wrangler.jsonc` | Worker name `arcanum`, entry `dist/server/index.js` (uploaded as built, `no_bundle`), R2 binding `BOOKS` → bucket `arcanum-books`, preview URLs disabled. |
| `package.json` | `wrangler` pinned as a dev dependency; `npm run deploy` (build + `wrangler deploy`), `npm run cf:dev` (local Worker with simulated R2). |
| `scripts/import-rulebooks.py` | Unchanged upload/verification logic. Against Cloudflare, simply omit `bypass_token` (that field was only for the Sites dispatcher). |

## Limits checked (Workers Free plan, December 2026)

- Worker size: the built Worker is 1.78 MB raw / about 0.38 MB gzip (limit 3 MB compressed on Free).
- R2: 37 PDFs total 0.66 GB plus 37 reference files of about 0.1 GB; the R2 free allowance is 10 GB.
- Request body: the largest PDF (Races of Eberron) is 82.9 MB, below the 100 MB request body limit, so the existing upload-through-Worker route works.
- Free plan CPU time per request is 10 ms. Password checks and R2 streaming are light, but this has not been measured on Cloudflare yet. If players see `503`/exceeded-CPU errors, the $5/month Workers Paid plan removes this constraint.
- Enabling R2 asks for a payment method even within the free allowance.

## One-time setup (owner)

1. Create a Cloudflare account and enable R2 (Dashboard → R2).
2. In a checkout of `main`: `npm ci`, then `npx wrangler login`.
3. Create the bucket: `npx wrangler r2 bucket create arcanum-books`.
4. Set the runtime secrets (each prompts for the value; nothing is written to disk):
   ```sh
   npx wrangler secret put SITE_ACCESS_PASSWORD   # table password for players (can stay the same as today)
   npx wrangler secret put SITE_SESSION_KEY       # long random string, e.g. `openssl rand -base64 48`
   npx wrangler secret put BOOK_IMPORT_TOKEN      # separate long random string, admin-only
   ```
   Secrets can only be set once the Worker exists; if wrangler asks, confirm creating it, or run step 5 first (the Worker fails closed with `503` until both access secrets exist).
5. Deploy: `npm run deploy`. Wrangler prints the URL, e.g. `https://arcanum.<account>.workers.dev`. A custom domain can be attached later in the dashboard (Workers → arcanum → Settings → Domains & Routes).
6. Upload reference data and PDFs from the computer that has the original PDFs (requires Python with `requests`, and a fresh `npm run build` so `.qa/reference-upload` exists):
   ```sh
   python scripts/import-rulebooks.py
   ```
   Paste one line of JSON on the hidden prompt:
   ```json
   {"url":"https://arcanum.<account>.workers.dev","site_password":"<table password>","import_token":"<BOOK_IMPORT_TOKEN>","pdf_directory":"/path/to/pdf/folder"}
   ```
   The script checks every local file's size and SHA-256, uploads only files that are missing or different, and verifies each file and the PDF byte ranges afterwards. It can be re-run safely.

## Moving player data from ChatGPT Sites

Characters (including manual overrides and effects saved on the sheet), custom
content, roll log and favourites are stored only in each player's browser (`localStorage` key
`arcanum35-v1`), bound to the old site's address. There is no server copy to
migrate. Each player has to:

1. Open the old site and choose **Export all data** (sidebar) → `arcanum35-backup.json`.
2. Open the new site, enter the table password, and import that file with the **Import** button on **My characters**.

The storage format is still version 1, unchanged since the first release, so
Version 21 backups import into 21K. Import brings over characters and custom
content as new copies; the roll log and favourites are not imported. Keep the
old site running until every player has confirmed their import.

## Updating later

`git pull`, then `npm run deploy`. Reference data only needs re-uploading when
`scripts/build/reference-inputs.json` changes; PDFs only when the sourcebook set
changes. Changing `SITE_ACCESS_PASSWORD` or `SITE_SESSION_KEY` signs everyone out.

## Verification done for this change (3 Dec 2026)

Local only, with `wrangler dev --local` (simulated R2), no Cloudflare account:
unauthenticated `/` redirects to `/access`; a wrong password returns 401; the
correct password sets the `__Host-arcanum-access` cookie and serves the app;
a PDF request without a session redirects to the password page; an import with
a wrong token returns 403; `scripts/import-rulebooks.py` uploaded and verified
all 37 reference files (and skipped them on a re-run); the compendium loaded its
16,814 entries from simulated R2 in Chromium without console errors.
Not verified: real Cloudflare deployment, PDF uploads (no PDFs on the test
machine), CPU time on the Free plan, custom domains, mobile browsers.
