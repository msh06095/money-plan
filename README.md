# My Money Plan

_“My Money Plan” is a placeholder name. To rename the app, change the name in `index.html` (the `<title>` and `apple-mobile-web-app-title` lines) and in `manifest.webmanifest` (`name` and `short_name`)._

A private, offline companion for the 8-week financial diet program. It runs in the phone's browser and can be added to the home screen like an app.

- No accounts and no bank linking. Everything you enter is stored only on the phone that entered it.
- Works offline after the first visit.
- Inspired by the BodySlims program and The Financial Diet. Not affiliated with either. Not financial advice.

## What's in this folder

| File | What it does |
| --- | --- |
| `index.html` | The page that loads the app |
| `app.js` | All the screens and logic |
| `content.js` | The 8 weeks of course content and journal prompts. Edit text here. |
| `styles.css` | Colours, fonts and layout |
| `manifest.webmanifest`, `icons/` | Name and icon for the home screen |
| `sw.js` | Makes the app work offline |

## Put it on GitHub Pages (free)

1. Unzip `money-plan.zip`. You'll get a folder called `money-plan`.
2. Go to https://github.com and sign in (or create a free account).
3. Click the **+** in the top-right corner, then **New repository**.
4. Name it `money-plan`. Choose **Public** (free GitHub Pages needs a public repository). Leave everything else as it is and click **Create repository**.
5. On the new repository's page, click the link **uploading an existing file**.
6. Open the `money-plan` folder on your computer, select everything inside it (including the `icons` folder), and drag it all onto the GitHub page. Drag the files inside the folder, not the folder itself.
7. Wait for the files to finish uploading, then click **Commit changes** at the bottom.
8. Click **Settings** (top of the repository), then **Pages** in the left sidebar.
9. Under **Build and deployment**, set **Source** to **Deploy from a branch**. Set **Branch** to **main** and the folder to **/ (root)**, then click **Save**.
10. Wait a minute or two and refresh the page. A box at the top will show your link, which looks like `https://YOUR-USERNAME.github.io/money-plan/`.

## Add it to your phone

- **iPhone (Safari):** open your link, tap the **Share** button, then **Add to Home Screen**.
- **Android (Chrome):** open your link, tap the **⋮** menu, then **Install app** (or **Add to Home screen**).

The first time it opens, it asks for your savings goal, daily amount and start Sunday. You can change these later with the gear button on Today.

Your entries live in the app on that phone only. On iPhone, the home-screen app and a Safari tab keep separate data, so use one or the other. To keep a copy, open the gear on Today and choose **Download a backup**.

## Making changes later

1. Edit the file on your computer (for example `content.js` to change course text).
2. In your GitHub repository, click **Add file**, then **Upload files**, drag in the changed file and click **Commit changes**. It replaces the old one.
3. Open `sw.js` and change `moneyplan-v1` to `moneyplan-v2` (then `v3`, and so on) every time you upload changes. Upload `sw.js` too. This tells phones to download the new version.
4. Close and reopen the app on your phone, maybe twice, to see the update.

## Good to know

- Your repository is public, so anyone with the link can see the app and the course text. Nobody can see what you enter in the app; that stays on your phone.
- Fonts (Gilda Display and DM Sans) load from Google Fonts the first time and are then saved for offline use.
