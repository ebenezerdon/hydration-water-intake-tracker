# Hydration — Water Intake Tracker

A small, beautiful web app to track your daily water intake, set goals, and receive gentle nudges (in-page reminders). All data is stored in your browser's localStorage so it persists across reloads.

Features
- Set a daily goal (ml) and save it
- Quick-add buttons (100, 250, 500 ml) and custom amounts
- Visual progress ring showing percent of goal completed
- Editable and deletable entries for today
- Reminders (in-page nudges) at configurable intervals
- Streak counter for consecutive days meeting the goal
- Keyboard shortcuts: Space adds 250 ml, G focuses goal input
- Accessible markup, keyboard navigable, and respects prefers-reduced-motion

Files
- index.html — main HTML (includes Tailwind and jQuery via CDN)
- styles/main.css — custom styles complementing Tailwind
- scripts/helpers.js — data storage, validation, utilities
- scripts/ui.js — UI rendering and event handling (exposes window.App)
- scripts/main.js — entry point that calls App.init and App.render

Notes
- The app intentionally uses jQuery for DOM manipulation as required.
- Reminders are simple in-page intervals that only work while the page is open.
- LocalStorage keys: hydration.entries.v1 and hydration.settings.v1

How to run
1. Open index.html in a modern browser.
2. Set your daily goal and start adding water entries.

Accessibility
- Semantic HTML and ARIA attributes provided
- Focus styles and keyboard shortcuts supported
- respects prefers-reduced-motion

License: MIT
