# Recipes

Our family recipe binder, as a website that works on phones and tablets.

## Open it

Once GitHub Pages is turned on, the app lives at the address shown under **Settings → Pages** (it looks like `https://YOUR-NAME.github.io/recipes/`).

## Put it on an iPhone or iPad home screen

1. Open the address above in **Safari**.
2. Tap the **Share** button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**, then **Add**.

It now opens like an app, with its own "Recipes" icon.

## What you can do in the app

- Tap a recipe, then tick off **ingredients** as you gather them and **steps** as you finish them.
- **A− / A+** makes the text smaller or bigger. The **sun** button keeps the screen on while you cook.
- **Recipes | Folders** on the front page switches the list between every recipe and your folders.
- **Folders** opens the folder menu: create a folder, open one, or start from an AI suggestion. On a recipe, tick the folders it belongs in. Folders are saved on the device you make them on.
- **Share recipe** sends the recipe card picture to Messages, Photos and so on.
- **PDF** downloads the printable binder page. **All as PDF** on the front page gets every recipe in one file.
- **Add a recipe** on the front page: snap a photo of a recipe, Claude reads it, and it shows up under **Added from photos** a couple of minutes later. Needs the family passcode. Setup steps are in [helper/SETUP.md](helper/SETUP.md).

## What's in this folder

| File or folder | What it is |
|---|---|
| `index.html` | The whole app, including all the recipe text (built, don't edit by hand) |
| `add.html` | The Add a recipe page |
| `data/binder/` | The original binder recipes |
| `data/added/` | Recipes added from photos. Edit or delete a file here to fix or remove a recipe |
| `data/folder-suggestions.json` | The AI suggestions in the Folders menu. Update it when recipes are added |
| `tools/` | The builder that turns `data/` into the site |
| `helper/` | The Add a recipe helper (Cloudflare Worker) and its setup steps |
| `.github/workflows/build-site.yml` | Rebuilds the site automatically whenever `data/` changes |
| `cards/` | The recipe card pictures used by Share |
| `originals/` | Photos of the original clippings |
| `pdfs/` | Printable binder pages |
| `manifest.webmanifest`, `*icon*.png` | The home screen name and icon |

The site is generated from the recipe data in `data/`. When anything there changes, GitHub rebuilds the PDFs, share cards and `index.html` on its own (see the **Actions** tab).
