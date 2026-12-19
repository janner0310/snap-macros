# Snap Macros

An offline-first nutrition tracker for gym goers, built with Expo (React Native) for Android and iPhone.

## Features so far
- **Today:** calories and protein/carb/fat progress against your goals, with entries grouped by meal
- **Add food:** search a built-in offline food database (no internet needed), pick grams or servings, add foods by hand, and log recent foods again with one tap
- **History:** daily totals, plus your 7-day average calories and protein
- **Barcode scanner:** scan packaged food to get its nutrition from Open Food Facts. Scanned products are saved on the phone, so they work offline next time.
- **Goals:** calorie and macro targets
- All data is stored on the phone in SQLite

## Next
- Nutrition label reading
- Photo recognition (on-device model offline, AI estimate when online)
- Cloud backup and sync (Supabase)

## Run it
1. Install the **Expo Go** app on your phone.
2. In this folder, run:
   ```
   npm install
   npx expo start
   ```
3. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

## Check the code
```
npx tsc --noEmit
npx expo lint
```

