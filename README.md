# Amazon BSR Helper (Chrome Extension)

## Features

- Shows **BSR, ASIN, Upload Date** on Amazon search results.
- Filters results by:
  - BSR ≤ user value
  - Product age (Days ≤ user value)
- Hides products from a predefined **brand blacklist**.
- Sorts visible products by BSR (asc / desc).
- Side panel open/close via toolbar button.

## Tech

- Manifest V3
- Vanilla JavaScript (content script + UI)
- Chrome Storage API
- Chrome Side Panel API

## How to run locally

1. Open `chrome://extensions/`
2. Turn on **Developer mode**
3. Click **Load unpacked**
4. Select the `AMAZON-HELPER-EXTENSION` folder
5. Open any Amazon search page (e.g. `amazon.com/s?...`)
6. Use the top panel to apply filters and sorting.
