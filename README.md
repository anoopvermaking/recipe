# Recipe Scaler — portion planning edition

A lightweight, offline-first recipe scaler. Its portion-planning estimate helps a cook compare the number of portions planned with the expected number of eaters. It reports possible surplus or shortage servings; it does **not** claim to measure actual food waste.

## Features
- Scale recipe quantities from original to desired servings.
- Display common kitchen fractions or decimals.
- Load sample recipes, copy a recipe, and print results.
- Compare planned portions with expected eaters.
- Client-side calculation; no account or recipe upload required.

## Run
This is a static web app. Use a local server from the repository root:
```bash
npm install
npm test
npm run serve
``
Then visit http://localhost:5500.

## Test suite
Run `npm test` for deterministic unit tests covering scaling, fractional factors, immutability, invalid inputs, numeric bounds, XSS-shaped text, and portion estimates. GitHub Actions runs these checks on pushes to the improvement branch and pull requests to main.

## Security & privacy
- Recipe calculations are performed in the browser.
- User-entered recipe labels are rendered as text, not interpreted as HTML.
- No credentials or personal recipe data are transmitted by this app.
- Client-side validation improves usability but is not a security boundary for a server, since no server-side processing occurs.

## Food-waste alignment
The portion planner makes over-preparation visible before cooking by comparing planned servings with expected eaters. It is a planning proxy, not a measured food-waste sensor. Real impact claims require user studies or measured kitchen data.
