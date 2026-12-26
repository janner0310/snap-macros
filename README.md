# Snap Macros

An offline-first nutrition tracker for gym goers, built with Expo (React Native) for Android and iPhone.

## Features so far
- **Welcome flow:** the first time you open the app, a few friendly questions, one per screen: your name, kg/cm or lb/ft, age, height and weight, day job and workout days, a quick health check, your goal (with a pace or a date), what drives you, and how you like to eat (balanced, high protein or lower carb). Then it shows a plan made for you. Under 18s, pregnancy, an eating disorder or a health condition get a gentler plan or no calorie cut. "Maybe later" leaves a Finish setting up card on Today. Name, units and motivation can be changed on the Account tab.
- **Today:** calories and protein/carb/fat progress against your goals, with entries grouped by meal
- **Add food:** search a built-in offline food database (no internet needed) of about 360 foods, including about 300 Filipino ones: ulam (adobo, sinigang, bicol express, humba, papaitan, chicken pastel), silog plates, pancit and noodle soups, Bisaya and Mindanao dishes (tinowa, utan, kinilaw, bam-i, pastil), street food, kakanin, breads and sweets, local fruit, drinks, and McDonald's Philippines items with their published values. Search works in English or Filipino (kanin, manok, itlog), pick grams or servings, add foods by hand, and log recent foods again with one tap
- **Fiber, sugar and sodium:** tracked alongside calories, protein, carbs and fat for built-in foods, barcode products (from Open Food Facts), photo estimates and foods added by hand. Today shows fiber against a guide of 14 g per 1,000 kcal and sodium against the WHO limit of 2,000 mg. After updating, re-run `supabase/schema.sql` so cloud backup keeps these values (it is safe to run again).
- **Key and all nutrients:** tap a food on Today to see its key nutrients (saturated fat, fiber, sugars, cholesterol, sodium, potassium, calcium, iron) with % Daily Value, plus a full label: fat types, cholesterol, 7 minerals and 11 vitamins. Built-in foods carry key-nutrient estimates per 100 g (`src/data/keyNutrients.ts`), barcode products bring whatever their label lists on Open Food Facts, and photo estimates ask the AI for them. Re-run `supabase/schema.sql` so cloud backup keeps them too.
- **Wins:** milestones for logging (days logged, streaks), body progress (first kilo, a quarter, halfway, three quarters, goal) and habits (protein and calorie targets). A new win pops up once with a short celebration; Progress shows your wins and the next one to aim for, and the Wins screen has every badge plus personal bests. Each week starts with a recap of the week before on Today. Wins are worked out from your log and weigh-ins, and what has been celebrated syncs with your other phones.
- **Water:** tap + on Today to add a glass. The daily goal follows body weight (about 35 ml per kg) or your own amount, and the glass size is yours to pick (Account > Water goal). Hitting the goal counts toward two Wins, and the AI coach knows today's water.
- **Reminders:** meal, water, supplement and weekly weigh-in reminders at times you choose (Account > Reminders). They are local notifications scheduled for the next 7 days and rebuilt whenever the app opens or you log something, so a reminder is skipped once that meal is logged, the water goal is reached or the supplements are ticked off. Tapping one opens the right screen. Reminders need the phone app (a new development build after this update) and are saved on each phone separately.
- **Training and rest days:** pick the weekdays you train (Settings) and, if you like, eat 5 to 15% more on those days. The extra goes to carbs, rest days come down a little so the week still matches your plan, and protein and fat stay the same. Today shows a Training or Rest day chip; tap it to switch that day.
- **Body:** waist, chest, arms, thighs, hips, neck and body fat with how each has changed (synced), plus private front, side and back progress photos with a then-and-now view. Photos stay on the phone and are never uploaded.
- **Settings and dark mode:** one Settings screen (gear on Account) for theme (Auto, Light or Dark), units, training days, habits, and a CSV export of the whole food log for Excel or Sheets.
- **Reminders keep working:** besides the next 7 days of reminders, a few gentle "come back" nudges go out on days 7, 10, 14, 21 and 30, only if the app hasn't been opened since.
- **Account:** Google or email sign-in. Email has a Sign in / Create account switch, show password, confirm password (8+ characters), Forgot password (a reset link that opens the app), Resend confirmation email and plain-language errors. Signed in, you can change your password or delete your account and its cloud backup (needs supabase/schema.sql run again; your log stays on the phone).
- **Shared phones:** when you sign out you can keep your log on the phone or remove it. If a different account signs in on a phone that still holds someone else's log, nothing uploads until you choose: start fresh, or add it to your account.
- **History:** daily totals, plus your 7-day average calories and protein
- **Barcode scanner:** scan packaged food to get its nutrition from Open Food Facts. Scanned products are saved on the phone, so they work offline next time.
- **Photo recognition:** take or pick a meal photo (or type what you ate) and AI estimates each item's grams and macros. You review and adjust before saving. Without a Gemini key, or when you're offline, the phone recognizes the dish itself (Google's on-device AIY food model, about 2,000 dishes) and suggests a typical portion. This needs a development build, not Expo Go.
- **Goals and diet plan:** answer a few questions (age, height, weight, day job and workout days, health check, goal weight, pace, eating style) and the app works out your daily calories with the Mifflin-St Jeor formula and sets protein, carbs and fat for lifting. You can still edit the targets by hand. Instead of a pace, you can pick the month you want to reach your goal (for example June 2027): the app works out the weekly pace, warns if it is faster than is safe (over 1% of body weight a week when losing, or 0.5 kg a week when gaining), and the Goals tab counts down the days and tells you whether you are on track.
- **Calorie check-in:** after about 2 to 3 weeks of logging food and weight, the app works out what your body really burns and suggests a new daily target if you're off your pace. You accept it or tap Not now, on Today or the Goals tab. Changes are small (at most 150 kcal down or 250 up, then 2 weeks to settle), never go below the safe minimum, and need most days fully logged. It's off for pregnancy or an eating disorder. The plan remembers what it learned when you edit it. Works offline.
- **Repeat meals fast:** an empty meal on Today offers "Same as yesterday" when you ate that meal yesterday. Tap the bookmark on a meal to save it to My meals, then log it again in one tap from Add food.
- **What fits my macros?** Tap it on Today to see foods and portions that match what you have left. A meal gets its share of what's left, so lunch leaves room for dinner. It tries real pairings (ulam with rice and gulay, silog, bread, snacks with fruit), puts your own recipes, saved meals and usual foods first, warns when a pick is salty, and logs it in one tap. Once you reach your protein, carbs or fat, Today says so and the ideas switch to foods that fill the ones you still need, within the calories you have left. "Not for me" hides a food, and **Foods I avoid** leaves out pork, beef, all meat, or common allergens (labels follow typical recipes, so check brands yourself). Works offline.
- **Recipes:** add the ingredients of a home-cooked pot, say how many servings it makes, and log one serving (or ½, 2, or your own number) from Add food. Search over 100 raw ingredients in English or Filipino (manok, toyo, suka), foods from the list, products you scanned, or type one in by hand. Weigh the cooked dish and you can log your portion in grams. Editing a recipe doesn't change what you already logged. Works offline and syncs with cloud backup (no database changes needed).
- **Supplements:** keep a list of what you take (creatine, fish oil, vitamins and more, from presets or your own) and tick each one off on Today. Ticking logs it in the Supplement meal, so any calories count and it syncs. The list shows the last 7 days for each.
- **AI coach:** a Coach tab to ask about food, macros, supplements and progress. It sees a summary of today's log, the last 7 days, your goal, weight trend, supplements and foods you avoid, and answers in English or Filipino. Needs a signed-in account, like AI photo estimates (the Gemini key stays on the server); general guidance, not medical advice.
- **Weight tracking:** log your weight, see it on a chart against your goal weight, your BMI and healthy weight range, your weekly trend, and an estimated date to reach your goal. Profile and weigh-ins sync with cloud backup (no database changes needed).
- **Cloud backup and sync (optional):** sign in on the Account tab to back up your log, goals and scanned products to your own Supabase project and sync them across phones. Sign in with email or **Continue with Google**. Everything keeps working offline and syncs when you're back online.
- All data is stored on the phone in SQLite first

## Run it
1. Install the **Expo Go** app on your phone.
2. For cloud backup and sign-in, create a free project at https://supabase.com, open its **SQL Editor**, paste in `supabase/schema.sql` and run it. Then copy `.env.example` to `.env.local` and add the project URL and publishable key (Project Settings -> API). `.env.local` is ignored by Git.
3. For AI photo estimates and the coach, deploy the Edge Function in `supabase/functions/ai/index.ts` (Dashboard -> Edge Functions -> Deploy a new function -> Via Editor, name it `ai`) and add the secret `GEMINI_API_KEY` (a free key from https://aistudio.google.com/apikey) under Edge Functions -> Secrets. The key stays on the server; signed-in users get 60 AI requests a day (`AI_DAILY_LIMIT` to change). Without it, photos are still recognized on the phone.
4. In this folder, run:
   ```
   npm install
   npx expo start
   ```
5. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

## Development build (needed for offline photo recognition)
Expo Go can't run the on-device food model, so install your own build of the app once:
1. `npx eas-cli@latest login` (free Expo account)
2. `npx eas-cli@latest build --profile development --platform android`
3. When it finishes, scan the QR code on your phone to install the APK.
4. Run `npx expo start` and open the app from the new build instead of Expo Go.

Rebuild only after adding native libraries or changing `app.json`. Everyday code changes still reload instantly.

The model (`assets/models/food_v1.tflite`) is Google's AIY food classifier from TF Hub, licensed Apache-2.0.

## Google sign-in (optional)
The Account tab has a **Continue with Google** button. It stays switched off (and says so) until Google is turned on in your Supabase project:
1. In Google Cloud, open **Google Auth Platform** (https://console.cloud.google.com/auth/overview) and set up the consent screen: app name, your support email, **Audience: External**. While it's in **Testing**, add the Google accounts that may sign in under **Test users**.
2. Under **Clients**, create an OAuth client of type **Web application**. Under **Authorized redirect URIs**, add the callback URL shown on Supabase's Google provider page (`https://<your-project>.supabase.co/auth/v1/callback`). Copy the client ID and secret.
3. In Supabase, open **Authentication -> Sign In / Providers -> Google**, turn it on, paste the client ID and secret, and save.
4. In Supabase, open **Authentication -> URL Configuration** and add these **Redirect URLs**: `snapmacros://**` (the phone app) and `http://localhost:8081/**` (the web preview).
5. Google sign-in uses `expo-web-browser`, so it needs a development build made after this feature was added.

No key goes in `.env.local` for this: the client secret stays in Supabase.

## iPhone (TestFlight and App Store)
The iPhone app is set up (app ID `com.jannerous.snapmacros`, iPhone only, no export-compliance question on upload, **Sign in with Apple** on iPhones). No Mac is needed; EAS builds it in the cloud.
1. Join the Apple Developer Program ($99/year, Individual) at https://developer.apple.com/programs and wait for approval.
2. In Supabase, open **Authentication -> Sign In / Providers -> Apple**, turn it on and add `com.jannerous.snapmacros` under **Client IDs**. That's all native iPhone sign-in needs (no Services ID or secret key).
3. Build: `npx eas-cli@latest build --profile production --platform ios` (sign in with your Apple account when asked; EAS creates the certificates and turns on the Sign in with Apple capability).
4. Upload to TestFlight: `npx eas-cli@latest submit --platform ios`. Then add testers in App Store Connect -> TestFlight; they install the free TestFlight app.

## Web version (free, for iPhones without TestFlight)
The same app runs in Safari and can be added to the Home Screen. It has no reminders, progress photos or offline photo recognition. Barcode scanning needs a connection the first time. The food log is saved in the browser, so sign in to back it up.
1. Build it: `npx expo export --platform web` (uses the Supabase settings in `.env.local`).
2. Put it online: `npx eas-cli@latest deploy --prod` (EAS Hosting, free plan). The first time, it asks for a name; the address becomes `https://<name>.expo.app`.
3. In Supabase, open **Authentication -> URL Configuration** and add `https://<name>.expo.app/**` to the **Redirect URLs**, or email links won't open the web version.
4. On the iPhone, open the address in Safari and follow the steps on screen.

Repeat steps 1 and 2 to update it. To try a build first, run step 2 without `--prod`. The page settings, icons and Home Screen name are in `public/`, and `src/components/WebGate.web.tsx` handles the Home Screen steps and using one tab at a time.

## Updates without a new build
Builds made from this version on check for over-the-air updates when they open (EAS Update) and use them the next time they start. Only JavaScript changes (screens, text, logic) can be sent this way; adding a library with native code, or changing app.json plugins or icons, still needs a new build. The runtime version is a fingerprint of the native code, so an update only reaches builds it can run on.

To send the current code to everyone on the preview APK:
```
npx eas-cli@latest update --channel preview --environment preview --message "What changed"
```
Use `--channel production --environment production` for the Play Store build. `--environment` brings in the Supabase settings from Expo's environment variables.

## Check the code
```
npx tsc --noEmit
npx expo lint
npm test
```

`npm test` runs the automatic checks in `tests/` (food data, diet-plan math, coach summary, saved meals and more). It needs Node 22.15 or newer.
