# 5H13studio — 1:1 Product Studio

Installable web app for square (1080×1080) product photos for online stores:
background removal (small AI model on the phone, with a simple colour remover for plain backgrounds), crop, brightness, contrast, saturation and exposure controls, per-store logo overlays, box-label text reading (OCR), 5H13 brand stamp and backdrops, PNG export/share.

**Live app:** https://www.5h13shops.app/studio/

## Make (v1.9.0)
The **Make** tab turns the photo into a finished post, story, seasonal banner or card (a listing for a property, a label for an artwork, a project card for interiors, a specs card for equipment and so on), or a 10-second video or GIF. It is free, and everything is made on the person's device.
Its page is `make.js` and `make.css`. The drawing tools (`engine.js`) come from the 5h13Shops Studio and are added when Shops is built (`scripts/apps/build.mjs`), so a design changed in Shops changes here too after the next build. They are not in this folder: Make shows an error when the app is opened straight from here, and the tab is hidden on the old addresses.

## On a computer (v1.10.0)
From 860 px wide, `desktop.css` puts the tools on the left, the photo in the middle and its settings on the right, Make included. A photo can be dropped on the page, the mouse wheel resizes it and Ctrl+Z undoes. Phones keep their own layout.

## Install on a phone
- **iPhone / iPad:** open the link in Safari → Share → *Add to Home Screen*
- **Android:** open in Chrome → *Install app* (or the Install button in the app)

## AI text reading (optional)
In the **Label** tab, *AI text reading · Gemini* lets each person paste their own free Google Gemini API key (from https://aistudio.google.com/apikey).
Label photos are then read by Gemini, which handles curved, shiny and stylish labels far better. The key is stored only on that person's device and photos go straight to Google; no key is built into the app.
If there is no key, the person is offline, the key fails or the free limit is reached, the built-in reader (Tesseract) is used automatically.
The app asks Google which models the key can use and picks the newest Flash / Flash-Lite, so it keeps working when Google renames models.

Works offline after the first visit. The AI background remover downloads its files (`ai/`, ~15 MB) the first time it is used; text reading downloads its engine (~5 MB) the first time it is used. Both are then kept for offline use.

## Make a scene (v1.11.0)
In Make, a painting, print, photo or sculpture is shown in a room at its real size. The rooms and the drawing come from Shops (`public/rooms/`, `src/modules/gallery/rooms.ts`), and a person can add a photo of their own wall; that photo stays on the device.

On a computer 1100 px or wider, settings chosen once (kind of business, size, music, look, photo shape, frame, place and brand) are buttons beside the picture that open and close. `part()` in `make.js` decides this.

## Sample photos (v1.11.0)
`samples/` holds the photos shown before a person adds their own: three on the Photo tab, and one that suits each kind of business in Make.
Who took them and their licences are in `samples/credits.html`, linked in the info window. Eight are CC BY 2.0, so that page must stay; change it whenever a photo changes. Give a changed photo a new file name, because devices keep the old one.

## Licences
AI remover: U²-Net small (Apache-2.0) and ONNX Runtime Web (MIT) — see `ai/LICENSES.txt`.

## Deploying (GitHub Pages)
Settings → Pages → *Deploy from a branch* → `main` / `(root)`.
All paths are relative, so it runs from `/studio/` as-is. `.nojekyll` skips Jekyll processing.

## Updating
After changing files, use one new version number in `sw.js` (`VERSION`), `app.js` (`APP_VERSION`) and everywhere in `index.html` (`?v=` and the small script above `app.js`). A page then never runs with older files kept on a device. The Shops tests check that they agree.

## Play Store
Paste the live URL into [PWABuilder](https://www.pwabuilder.com) → Package for stores → Android.
