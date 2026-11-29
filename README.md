# Forme: personal coach (ACL · strength · nutrition · triathlon)

A personal, local-first Progressive Web App (PWA) for iPhone. It covers rebuilding strength after an ACL reconstruction, regaining fitness, gaining weight and muscle with affordable Algerian food, and building the base to start triathlon training after 6 months.

- **Default language: French** (English available in Settings). Units are kg, cm, km, min and °C. Dates and times follow the phone's time zone.
- **No account, no server, no subscription.** All data stays in the iPhone's storage (IndexedDB).
- **Works offline** after the first visit.

---

## 0. Publish the app (once, from GitHub)

On github.com → repository **Gym** → **Settings** → **Pages** → *Build and deployment*: Source = **Deploy from a branch**, Branch = **claude/fitness-acl-triathlon-app-jkioyb**, folder **/ (root)** → **Save**. After 1–2 minutes the app is live at the address below (HTTPS, required for installation and offline mode). Only the app code is published: your personal data never leaves your phone.

## 1. Install on iPhone (5 minutes)

1. Open **Safari** (not Chrome) and go to the app address:
   **https://sehabaaymene01-stack.github.io/Gym/**
2. Tap the **Share** button (square with an arrow), then **"Add to Home Screen"**, then **Add**.
3. Open **Forme** from the Home Screen icon. It opens full screen like a native app.
4. Complete the setup (age, height, weight, knee, training days). The 26-week program is generated.

> ⚠️ Always use the app **from the Home Screen icon**. Safari may erase data from websites that are not installed after 7 days without a visit; installed apps are protected.

## 2. Back up your data (important)

- **Profile → Data → "Back up now"** downloads a `.json` file. On iPhone, choose **"Save to Files" → iCloud Drive**.
- A reminder appears on the Home screen if you haven't backed up in 14 days.
- **Restore**: Profile → Data → "Restore a backup…" (or on the first screen of a new install). Before restoring, the app first downloads a copy of your current data.
- CSV exports (workouts, weight, food, recovery) can be opened in Numbers or Excel.

## 3. Reminders on iPhone

On iPhone, a web app **cannot schedule notifications while it is closed** unless it pays for a push server. The free, reliable solution used here:

- **Profile → Reminders → "Save and export to Calendar"** creates an `.ics` file. Open it: the iPhone **Calendar** app adds your workouts (60 days ahead) plus your meal, water, weigh-in, weekly-review and grocery reminders, each with an alarm.
- After changing your schedule, **export again**: events are updated (same identifiers).
- No reminder is ever sent to "catch up" on a missed workout.

## 4. Update the app safely

Your data is **never** affected by an update: it lives in IndexedDB, separate from the code.

1. Change the code, then **bump `VERSION`** in `sw.js` (e.g. `forme-v1.0.1`).
2. `npm test` and `npm run e2e`.
3. Commit and push to the branch published on GitHub Pages.
4. On the iPhone, open the app: a **"New version available"** banner appears. Tap **Update**.

Storage changes go through versioned migrations (`js/db.js` → `MIGRATIONS`, and `BACKUP_VERSION` in `js/logic/backup.js`).

## 5. Run on a computer

```bash
npm start          # http://localhost:8080 (Node 18+, no dependencies)
npm test           # unit tests (planning, scheduling, nutrition, safety, backup, coach)
npm run e2e        # end-to-end tests in Chromium (needs Playwright installed)
```

---

## Features

| Area | What it does |
|---|---|
| **Home** | Today's session and status (not started / in progress / completed / rest / modified / recovery), calories and protein, today's meals with one-tap logging, water, weight and trend, recovery check-in, consistency streak, next milestone, a motivation message based on your data |
| **Strength split** | **Leg day = legs only.** **Push day** (chest, shoulders, triceps) and **pull day** (back, biceps) each add 3 light, knee-friendly leg exercises (tagged "jambes"), so every session works the legs. Phases 5–6: leg day + one full upper-body day (with legs) to leave room for swim/bike/run |
| **Program** | 6 phases (Foundations → Basic strength → Strength & endurance → Athletic capacity → Three disciplines → Assessment), 26 weeks, 3–6 days/week. Each phase has a goal, intensity, sets/reps/rest, progression criteria, a lighter final week, and a milestone. Moving to the next phase **depends on criteria**, not on the calendar (you can add a consolidation week) |
| **Sessions** | Warm-up, exercises (description, equipment, technique, common mistakes, **knee precautions**, starting-load guidance, easier alternative), cool-down. Load is guided by effort (RPE/reps in reserve), never to failure. Exercises marked **"physio"** (jumps, Nordic curl) are locked until you confirm your physio's approval |
| **Safety** | Pre-session symptom check: swelling, giving way, locking, sharp pain, chest pain, dizziness, unusual breathlessness lead to **stop + see a doctor**; moderate pain leads to a "knee" version (no impact, bike instead of running). Never progresses load after symptoms |
| **Tracking** | Sets with kg/reps, time, distance, rest timer, effort (RPE), knee pain, breathing comfort, notes, partial/completed status, last-session history and load suggestion (double progression) |
| **Scheduling** | Move (date/time or **drag and drop** in the week view), shorten, easier/recovery version, knee version, postpone, skip, repeat. Every change goes through a **conflict check** (never two hard sessions on the same day, at least 48 h between strength sessions, weekly load). Proposed adjustments are shown before applying; you can accept, reject or untick each one. Original date kept, history of changes |
| **Missed sessions** | Asks why and how much time you have, then recommends reschedule, short version, recovery or skip, **with the reasons**. After several missed sessions: gradual return (no backlog, next 2 sessions lighter). "Busy week" reorganizer |
| **Nutrition** | Targets (Mifflin–St Jeor + activity + 300 kcal surplus, protein 1.8 g/kg, fat 28 %, fiber, water), training day vs rest day, meal timing. ~80 affordable Algerian foods, **103 meals** (20 breakfasts, 60 main meals, 23 snacks: chorba frik/beïda/tchicha, harira, rechta, trida, berkoukes, couscous, mesfouf, loubia, adess, mtewem, tajine zitoune, dolma, kefta de sardines, chakchouka, mderbel, hmiss, karantika, msemen, baghrir, bsissa…) with macros computed from ingredients, estimated cost in DZD (editable), substitutions |
| **Meals** | Search + quantity (grams or household units), custom foods and recipes, favorites, copy yesterday, log the planned menu, optional photo (no calorie estimate from photos), what's left today with suggestions |
| **Meal plan & groceries** | Repeatable 7-day plan, portions scaled automatically to your target, replace a meal (sorted cheapest first), weekly grocery list with budget and checkboxes, share |
| **Progress** | Weight with 7-day average, weekly averages, gain rate (regression), **calorie review** (±150 kcal, only when needed, never automatic), realistic projection, strength per exercise, operated/healthy leg symmetry (LSI), running/cycling/swimming durations, measurements (both thighs), sleep, fatigue, knee, resting heart rate, cigarettes (optional) |
| **Triathlon** | Readiness per sport, access settings (pool, swimming level, bike), safety and technique guides, **readiness report** with criteria and a proposed next phase (never a race clearance) |
| **Coach** | 10 topics plus free-text questions (FR/EN keywords). Answers use your data, list their reasons, and offer actions (short version, gradual return, +150 kcal…). Works without a paid AI API |
| **Data** | IndexedDB with atomic transactions (all-or-nothing), migrations, validation, JSON backup/restore, CSV export, persistent storage requested, offline service worker, update banner |

## Known limitations

- **iOS notifications**: no automatic notifications while the app is closed (see §3: Calendar export). While the app is open, the rest timer works normally.
- **Prices** are rough estimates, editable in Groceries (touch a price). Nutrition values come from reference tables and are **estimates**, not measurements.
- **Meal photos** are only stored, not analyzed.
- **No automatic cloud sync** (by design: no account, no paid service). Backups go through iCloud Drive.
- The app **does not diagnose**: it applies conservative rules and points you to your doctor or physio.

## Structure

```
index.html, manifest.webmanifest, sw.js   PWA shell, installation, offline
css/app.css                               dark theme, mobile-first
js/data/      exercises, program (phases), session templates, Algerian foods, recipes
js/logic/     plan, schedule (conflicts, missed sessions), nutrition, safety, progress, coach, backup, ics
js/ui/        rendering, sheets, charts, the 9 views
js/db.js      IndexedDB + migrations     js/store.js  state + atomic writes
tests/        unit tests (node:test) + tests/e2e/run.mjs (Playwright, 21 scenarios)
```
