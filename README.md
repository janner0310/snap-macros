# Snap Macros

An offline-first nutrition tracker for gym goers, built with Expo (React Native) for Android and iPhone.

## Features so far
- **Today:** calories and protein/carb/fat progress against your goals, with entries grouped by meal
- **Add food:** search a built-in offline food database (no internet needed), pick grams or servings, add foods by hand, and log recent foods again with one tap
- **History:** daily totals, plus your 7-day average calories and protein
- **Barcode scanner:** scan packaged food to get its nutrition from Open Food Facts. Scanned products are saved on the phone, so they work offline next time.
- **Photo recognition:** take or pick a meal photo (or type what you ate) and AI estimates each item's grams and macros. You review and adjust before saving. Photos taken offline are kept on the phone and analyzed when you're back online.
- **Goals:** calorie and macro targets
- All data is stored on the phone in SQLite

## Next
- On-device food recognition that works fully offline
- Cloud backup and sync (Supabase), and moving the AI call behind a backend before publishing

## Run it
1. Install the **Expo Go** app on your phone.
2. For photo recognition, copy `.env.example` to `.env.local` and add a free Gemini API key from https://aistudio.google.com/apikey. `.env.local` is ignored by Git, so the key is never uploaded.
3. In this folder, run:
   ```
   npm install
   npx expo start
   ```
4. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

## Check the code
```
npx tsc --noEmit
npx expo lint
```
