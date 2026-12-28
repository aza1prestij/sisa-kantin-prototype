# Sisa Kantin: framework prototype (12 screens)

A clickable prototype of the *Sisa Kantin* canteen food-waste weighing platform, drawn for the policy paper **Sustainability Ecosystem Framework for Food Waste in Malaysian Public Schools**. It shows how canteen teams, Eco Warriors, schools, districts and KPM would use the platform that measures waste, tests the 15% gate, 20% target and 25% stretch, and feeds SDG Indicator 12.3.1(b).

**Live:** https://sisa-kantin-prototype.vercel.app (deploys automatically from `main` via Vercel)

> **Prototype with sample data.** Every school, figure and date is illustrative. No real school or student data is used. These are the earlier framework screens. The current app design lives in [`aza1prestij/Food-Waste-Management-for-Public-Schools-`](https://github.com/aza1prestij/Food-Waste-Management-for-Public-Schools-) and follows a later brief (Hulu Selangor pilot, 12.2 g per student per day baseline), so the numbers here will not match it.

## The screens

| # | Screen | User |
|---|---|---|
| 01 | Sign in | Canteen operator, Eco Warrior, teacher |
| 02 | Today's service | Canteen operator |
| 03 | Weigh entry (stage and edible/inedible pickers work) | Canteen operator |
| 04 | Plate-waste station (tray counter works) | Eco Warriors |
| 05 | Today's menu and dish tags | Canteen operator |
| 06 | Review and sync | Canteen operator |
| 07 | School overview | School head or teacher |
| 08 | Least-eaten dishes and headcount | School head, canteen |
| 09 | Data completeness | Coordinating teacher |
| 10 | District cohort progress | PPD / JPN |
| 11 | Gate evaluator | KPM |
| 12 | SDG 12.3.1(b) export | KPM |

Screens 01–06 are the mobile app (Bahasa Malaysia first). Screens 07–12 are the web dashboards.

## What's in this repo

| Path | What it is |
|---|---|
| `site/` | The built website that Vercel serves. Plain HTML and CSS, with a 4 KB script for the two interactive screens |
| `canvas/` | The source screens exported from the design canvas (`.dc.html`) and the canvas layout (`canvas.json`) |
| `tools/build.js` | Turns `canvas/` into `site/`: renders each screen, adds the home page, navigation and phone frame |
| `tools/dedupe.py` | Moves repeated inline styles into `site/prototype.css` to keep pages small |
| `tools/dc-lite.js`, `tools/prototype.css` | The small renderer and the shared stylesheet copied into `site/` |
| `tools/check.py` | Optional local check: loads every page and tests the interactions in a headless browser (needs Playwright) |
| `vercel.json` | Serves `site/` as-is with clean URLs. There is no build step on Vercel |

## Updating the site

1. Replace the files in `canvas/` with the latest export from the design canvas.
2. Rebuild: `node tools/build.js && python3 tools/dedupe.py`
3. Optional: `python3 tools/check.py`
4. Commit and push to `main`. Vercel deploys it automatically.

Node 18 or later and Python 3 are enough. There are no packages to install.
