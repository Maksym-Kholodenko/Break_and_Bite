# Break & Bite

**A meal-planning companion for busy students**  
**Course:** CS 295R — Web Development I: React  
**Status:** Work in progress (initial deployed prototype)

Break & Bite helps students make time for breakfast, lunch, and dinner around classes, work, and other commitments. The focus is building a regular eating routine, not tracking calories. An interactive purple jelly companion reacts to meal check-ins to make the experience more encouraging.

## Current Features

- **Home:** plan three daily meals and mark them as eaten.
- **Recipes:** browse 50 dishes with illustrations; search and filter by preparation time, meal type, dietary preferences, and ingredients available at home.
- **Recipe Details:** see ingredients, preparation instructions, and add a dish to a meal plan.
- **Weekly Calendar:** manage recurring classes and work shifts; find free windows for meals. Diagonal hatching marks scheduled blocks, while a horizontal strike-through indicates elapsed events.
- **Jelly Companion:** appears in the bottom-left sidebar; reacts to interaction and completed meals.
- **Local persistence:** meal plans and preferences are stored in the browser's `localStorage`.

## Tech Stack

React, JavaScript, Vite, HTML, CSS and Tailwind CSS.

## Run Locally

Requires Node.js and npm.

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal (typically `http://localhost:5173/`).

To create a production build:

```bash
npm run build
```

The static files are written to `dist/`.

## Deployment

Publish this repository on **Render → Static Site**:

- **Branch:** `main`
- **Build command:** `npm install && npm run build`
- **Publish directory:** `dist`

Navigation uses hash-based routes (e.g. `/#/recipes`), so an SPA rewrite rule is not needed for this version.

## Project Status and Next Steps

This is an early prototype. Planned improvements include more companion reactions, levels and customization, better meal reminders, accessibility improvements, and further testing of recipe content and illustrations.

The app currently stores information only in the visitor's browser; it does not have a backend or user accounts.
