# Google sign-in (for Google Calendar & Meet and Gmail)

Google only lets registered apps sign people in. Because Week Planner is your own app, you register it once in your own Google account. It's **free** (no billing account or card), and set to **Internal** it's limited to your company and skips Google's review. Takes about 10 minutes.

> If your company's Google admin doesn't let you create Google Cloud projects, ask them, or skip Google for now. Everything else works without it.

## 1. Create a Google Cloud project
1. Go to **console.cloud.google.com** and sign in with your **work** Google account (the one your calendar is on). Accept the terms if asked.
2. Click the project picker at the top left → **New project**. Name: *Week Planner*. Leave Organisation and Location as they are → **Create**.
3. Make sure **Week Planner** is selected in the project picker.

If Google offers a free trial or asks for a card, skip it. It isn't needed.

## 2. Turn on the APIs
1. Search the top bar for **Google Calendar API** → open it → **Enable**.
2. Search **Gmail API** → open it → **Enable**.

## 3. Set up the sign-in screen
1. Search the top bar for **Google Auth Platform** (or APIs & Services → OAuth consent screen) → **Get started**.
2. App name: *Week Planner*; support email: yours → **Next**.
3. Audience: **Internal** → **Next**. *(If Internal is greyed out, your account isn't a company Google Workspace account: choose External, then under **Audience** add yourself as a **Test user**. Google then asks you to sign in again every 7 days.)*
4. Contact email: yours → **Next** → tick the agreement → **Create**.

## 4. Create the client and download it
1. In Google Auth Platform click **Clients** → **Create client**.
2. Application type: **Desktop app**; name: *Week Planner* → **Create**.
3. Click **Download JSON** and save the file. (Missed it? Click the client's name → download icon.)

## 5. Sign in from Week Planner
1. **Settings → Modules:** switch on **Google Calendar & Meet** and/or **Gmail** first.
2. **Settings → Google account → Import Google client file…** → choose the JSON. (Or paste the **Client ID** and **Client secret** from the same Google page.)
3. **Sign in with Google**. Your browser opens: pick your work account → **Allow** → go back to Week Planner. It shows *Signed in as …*.
4. Click **Done**.

## Good to know
- The client file only identifies the app; it isn't your password. You can import the same file on your other computers.
- Week Planner asks Google only for what the switched-on modules need: calendar events, and read-only Gmail.
- **Sign out** in Settings → Google account removes the sign-in from this computer. You can also remove access at myaccount.google.com → Security → Third-party connections.
