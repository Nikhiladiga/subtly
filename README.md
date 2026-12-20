<img src="assets/icon.svg" width="56" alt="">

# Subtly

Change the look of subtitles while you watch in desktop Chrome. Adjust the typeface, size, weight, italics, text color, background color and opacity. Move a line to the top or bottom of the player, even while paused.

[Download the extension ZIP](subtly.zip?raw=true) · [Watch the 19-second demo](assets/subtly.mp4) · [Live website](https://getsubtly.pages.dev/) · [Privacy policy](https://getsubtly.pages.dev/privacy)

## Install

1. Extract [subtly.zip](subtly.zip) into a permanent folder, or use the [extension folder](extension) in this checkout.
2. Open `chrome://extensions` in desktop Chrome and enable **Developer mode**.
3. Select **Load unpacked** and choose the folder containing `manifest.json`.
4. Start a video and enable subtitles in the player.
5. Open **Subtly** from Chrome’s Extensions menu. Pin it for quicker access.

Your changes apply immediately to supported players in open tabs. The switch restores the platform’s own captions. **Reset style** turns Subtly on and restores its initial settings.

## Playback checks

Captured in Chrome on macOS on 20 December 2026 with English subtitles. The examples show individual titles and player versions. Streaming services may change how they render captions.

| <img src="assets/logos/jiohotstar.png" width="24" height="24" align="absmiddle" alt="" /> [JioHotstar](assets/screenshots/jiohotstar-endgame.jpg) · Avengers: Endgame | <img src="assets/logos/zee5.jpg" width="24" height="24" align="absmiddle" alt="" /> [ZEE5](assets/screenshots/zee5-hanu-man-fullscreen.jpg) · Hanu-Man |
| --- | --- |
| ![Jeremy Renner in Avengers: Endgame with styled subtitles on JioHotstar](assets/screenshots/jiohotstar-endgame.jpg) | ![Teja Sajja in Hanu-Man with styled subtitles on ZEE5](assets/screenshots/zee5-hanu-man-fullscreen.jpg) |
| **<img src="assets/logos/sunnxt.png" width="24" height="24" align="absmiddle" alt="" /> [Sun NXT](assets/screenshots/sunnxt-enthiran.jpg) · Enthiran** | **<img src="assets/logos/prime-video.png" width="24" height="24" align="absmiddle" alt="" /> [Prime Video](assets/screenshots/prime-video-the-dark-knight.jpg) · The Dark Knight** |
| ![Rajinikanth in Enthiran with styled subtitles on Sun NXT](assets/screenshots/sunnxt-enthiran.jpg) | ![Heath Ledger and Christian Bale in The Dark Knight with styled subtitles on Prime Video](assets/screenshots/prime-video-the-dark-knight.jpg) |
| **<img src="assets/logos/netflix.png" width="24" height="24" align="absmiddle" alt="" /> [Netflix](assets/screenshots/netflix-the-amazing-spider-man.jpg) · The Amazing Spider-Man** | **<img src="assets/logos/youtube.png" width="24" height="24" align="absmiddle" alt="" /> [YouTube](assets/screenshots/youtube-the-batman.jpg) · The Batman (official trailer)** |
| ![Andrew Garfield and Emma Stone in The Amazing Spider-Man with styled subtitles on Netflix](assets/screenshots/netflix-the-amazing-spider-man.jpg) | ![Robert Pattinson and Zoë Kravitz in The Batman (official trailer) with styled subtitles on YouTube](assets/screenshots/youtube-the-batman.jpg) |

Styled text appeared on all six services. Top and bottom were captured on JioHotstar, ZEE5, Netflix and YouTube. ZEE5 and YouTube also exercised fullscreen and restoring the original captions. On YouTube, use **CC** to switch captions on or off. The extension targets the standard desktop player on www.youtube.com. Embedded players on other sites are outside its permissions.

## How it works

**Preserve original formatting** is on by default. Subtly keeps inline italics, bold, underlining and distinct speaker colors when the player exposes them. Turn it off to apply a uniform style. Native captions support standard WebVTT color classes. Custom players use the selected text color for the caption container’s base color and white dialogue. A player that exposes only plain text cannot supply the original formatting.

Subtly checks the active video for a showing subtitle or caption track. For custom players it looks for caption-specific attributes, then falls back to a short list of player-library classes. It measures the rendered text against the video and rejects controls and menus. A separate display layer follows the player, leaving timing and language selection to the streaming service.

If a player was open when you installed or updated Subtly, open the popup to reconnect without restarting playback. If nothing changes, check Chrome’s site access, select a text subtitle track and wait for dialogue. Refresh the tab if the popup still cannot connect. Burned-in text, image subtitles, browser picture-in-picture and fullscreen on a bare video element are outside the supported path. Large or long captions may shrink to fit. Font weights depend on the typefaces installed on your device.

## Privacy

Subtly runs on hotstar.com, zee5.com, sunnxt.com, primevideo.com and netflix.com, including HTTPS subdomains, plus www.youtube.com. It uses Chrome’s scripting permission to reconnect the bundled player script on those same sites when an open tab stops responding. It stores one set of style preferences in Chrome’s local extension storage. It sends no telemetry, saves no subtitle history and has no screenshot permission. Streaming accounts and subscriptions are separate.

## Website and tests

Open [index.html](index.html) locally to try the interactive preview. Cloudflare Pages serves the static site from the root of the `gh-pages` branch. If the Git integration is disconnected, deploy a clean export of that branch with `wrangler pages deploy <export-directory> --project-name=getsubtly --branch=gh-pages`. No build step is required. The preview uses the same controls as the extension and an original animated scene. It does not modify saved preferences.

For automated checks, use Node.js 22 or newer, npm, zip and unzip.

```sh
npm ci
npx playwright install chromium
npm test
```

Tests use generated media and local player fixtures, including a clean browser profile that loads the ZIP and checks every control. They require no streaming credentials. After changing extension files, recreate the ZIP before testing.

```sh
(cd extension && zip -q -X ../subtly.zip *.png *.js *.css *.html *.svg manifest.json fonts/*)
```

Space Grotesk and Space Mono are bundled with their [font licenses](extension/fonts). The demo uses an original animation and score. Player screenshots illustrate compatibility. Subtly is independent of the streaming services shown.
