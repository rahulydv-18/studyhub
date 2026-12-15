# StudyHub setup

## Step 1: Run on your laptop
    npm install
    npm run dev
Without Firebase it runs in DEMO MODE (data only on your device).

## Step 2: Turn on real login + admin (free Firebase plan)
1. Go to console.firebase.google.com, create a project (turn Analytics off).
2. Build > Authentication > Get started. Enable Google and Email/Password.
3. Build > Firestore Database > Create database > Production mode.
4. Firestore > Rules tab: paste the contents of firestore.rules and Publish.
5. Project settings (gear) > Your apps > Web (</>) > register app. Copy the config values into src/firebaseConfig.js.
6. Authentication > Settings > Authorized domains > Add: YOURNAME.github.io

## Step 3: Make yourself the ONLY admin
1. Open your app, log in once with your Google/email account.
2. Firebase > Authentication > Users: copy your User UID.
3. Firestore > Start collection `admins` > Document ID = your UID > add any field (example: role = admin) > Save.
4. Log out and log in again. You now see the Admin tab.
Only users listed in `admins` can write content. Rules enforce this on the server, so students cannot bypass it.

## Step 4: Publish
Push to GitHub (main branch). Settings > Pages > Source: GitHub Actions.

## Adding questions fast
Admin tab > Add content > MCQ Tests. Paste many lines like:
    Which gas do plants absorb? | Oxygen | Carbon dioxide | Nitrogen | Hydrogen | B | Plants use CO2.
Tip: ask Claude or ChatGPT to "convert these questions into this format".
