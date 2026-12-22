[![Subtly — Your subtitles. Your style. A Chrome extension for six video services.](assets/readme-cover.png)](https://getsubtly.pages.dev/)

<p align="center">
  <strong><a href="https://chromewebstore.google.com/detail/subtly/bmghahodmkipfeoaiifgclbpghhlcbcm">Add to Chrome</a></strong> &nbsp; · &nbsp;
  <a href="https://getsubtly.pages.dev/">Try the live demo</a>
</p>

**Subtly** lets you style subtitles in desktop Chrome while a video plays or pauses. Set your preferences once and keep them across JioHotstar, ZEE5, Sun NXT, Prime Video, Netflix and YouTube.

## Make captions easier to read

- **Too small?** Pick a typeface, adjust the weight and scale text from 60% to 200%.
- **Bright scene?** Change the text color or add a background and adjust its opacity.
- **Captions covering the action?** Move them to the top or bottom of the player.
- **Different speakers?** (Version 0.3.0 and later) Keep the original speaker colors, italics, bold and underlining when the player provides them. Turn off **Preserve original formatting** for a uniform look.

## Before and after

Each example shows the same frame with subtitles at 70% and 155%. Select a comparison to view it at full size.

<p align="center">
  <a href="assets/comparisons/01-JioHotstar.png"><img src="assets/comparisons/01-JioHotstar.png" width="32%" alt="JioHotstar, Avengers: Endgame. Small white captions become larger, bold yellow captions." /></a>
  <a href="assets/comparisons/02-ZEE5.png"><img src="assets/comparisons/02-ZEE5.png" width="32%" alt="ZEE5, Hanu-Man. White captions become larger and bolder." /></a>
  <a href="assets/comparisons/03-YouTube.png"><img src="assets/comparisons/03-YouTube.png" width="32%" alt="YouTube, The Batman trailer. Small white captions become larger, bold yellow captions." /></a>
</p>

<details>
<summary><strong>See screenshots from all six players</strong></summary>

| <img src="assets/logos/jiohotstar.png" width="24" height="24" align="absmiddle" alt="" /> [JioHotstar](assets/screenshots/jiohotstar-endgame.jpg) · Avengers: Endgame | <img src="assets/logos/zee5.jpg" width="24" height="24" align="absmiddle" alt="" /> [ZEE5](assets/screenshots/zee5-hanu-man-fullscreen.jpg) · Hanu-Man |
| --- | --- |
| ![Jeremy Renner in Avengers: Endgame with styled subtitles on JioHotstar](assets/screenshots/jiohotstar-endgame.jpg) | ![Teja Sajja in Hanu-Man with styled subtitles on ZEE5](assets/screenshots/zee5-hanu-man-fullscreen.jpg) |
| **<img src="assets/logos/sunnxt.png" width="24" height="24" align="absmiddle" alt="" /> [Sun NXT](assets/screenshots/sunnxt-enthiran.jpg) · Enthiran** | **<img src="assets/logos/prime-video.png" width="24" height="24" align="absmiddle" alt="" /> [Prime Video](assets/screenshots/prime-video-the-dark-knight.jpg) · The Dark Knight** |
| ![Rajinikanth in Enthiran with styled subtitles on Sun NXT](assets/screenshots/sunnxt-enthiran.jpg) | ![Heath Ledger and Christian Bale in The Dark Knight with styled subtitles on Prime Video](assets/screenshots/prime-video-the-dark-knight.jpg) |
| **<img src="assets/logos/netflix.png" width="24" height="24" align="absmiddle" alt="" /> [Netflix](assets/screenshots/netflix-the-amazing-spider-man.jpg) · The Amazing Spider-Man** | **<img src="assets/logos/youtube.png" width="24" height="24" align="absmiddle" alt="" /> [YouTube](assets/screenshots/youtube-the-batman.jpg) · The Batman (official trailer)** |
| ![Andrew Garfield and Emma Stone in The Amazing Spider-Man with styled subtitles on Netflix](assets/screenshots/netflix-the-amazing-spider-man.jpg) | ![Robert Pattinson and Zoë Kravitz in The Batman (official trailer) with styled subtitles on YouTube](assets/screenshots/youtube-the-batman.jpg) |

Select a screenshot to see it at full size. These examples were captured in Chrome on macOS with English subtitles. Player layouts and caption support can vary by title.

</details>

## Install in Chrome

1. [Open Subtly in the Chrome Web Store](https://chromewebstore.google.com/detail/subtly/bmghahodmkipfeoaiifgclbpghhlcbcm).
2. Click **Add to Chrome**, then **Add extension** to confirm.
3. Start a video and enable subtitles in the player. On YouTube, turn on **CC**.
4. Open **Subtly** from Chrome’s Extensions menu. Pause on a line of dialogue and try changing its size.

Switch Subtly off to restore the player’s own captions. **Reset style** turns Subtly back on with its default settings.

<details>
<summary><strong>Install manually from GitHub</strong></summary>

For features that haven’t reached the Chrome Web Store, check the version in the release or load the source folder directly.

1. [Download the ZIP](https://github.com/Nikhiladiga/subtly/releases/latest/download/subtly.zip) and extract it to a folder you’ll keep. If you cloned this repo, use [`extension/`](extension/) instead.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.

</details>

<details>
<summary><strong>Subtitles haven’t changed?</strong></summary>

Check that Chrome allows Subtly to run on the site. Reopen the popup to reconnect to a tab that was open during installation. If needed, refresh the tab and wait for the next line of dialogue.

Styling the player’s own subtitles requires a text caption track. It can’t change subtitles baked into the picture or supplied as images. Use the player’s fullscreen button. Picture-in-picture, video-only fullscreen and YouTube embeds on other sites are unsupported.

</details>

## Bring your own subtitles (0.4.0)

Start a movie, open Subtly and click **Subtitle file**. Choose a UTF-8 SRT or WebVTT file up to 2 MB. You can close the file window and keep watching, even when the player has no subtitles. If the player shows a second set of captions, turn off its CC setting.

- **A little out of sync?** Click **Earlier** or **Later** to move the entire file by 0.1 seconds per click.
- **Off by several seconds?** Pause as someone starts speaking, find the matching line and click **Sync this line to now**. The video stays paused. **Reset delay** restores the file’s original timing.
- **Done watching?** Click **Remove** to return to the player’s captions. Reloading the page or changing the video source also clears the file. You may need to reload it after an ad or a player restart.

One delay applies to the entire file. If the timing keeps drifting or scenes are missing, look for subtitles made for the same cut of the movie.

### Find subtitles online

In **Subtitle file**, expand **Find subtitles online**. Check the suggested movie title and year, select a language and click **Search subtitles**. If the title is missing, enter it manually. Choose **Apply** next to a release to load it directly into the player. You can use the same sync controls as for a local file.

Search requires a configured Subtly service. Results depend on provider availability, language coverage and download quotas. Only use subtitles you have permission to use.

## What stays on your device

Chrome stores your preferences locally. Online searches send the title, year and language through Cloudflare to configured providers. Applying a result sends its provider and file ID. Local file contents, streaming URLs, audio and video stay in the browser. Subtly reads visible caption text to style the current line, saves no transcripts and sends no telemetry. It needs access to the six supported services and uses Chrome’s scripting permission to reconnect to open tabs. [Read the privacy policy](https://getsubtly.pages.dev/privacy).

## How it works

The [player script](extension/player.js) looks for active HTML video captions first. For custom players it checks caption-related attributes, then falls back to known player classes. It draws the text in a separate layer over the video. For a [local file](extension/subtitles.js), Subtly uses the video’s playback position to find the active lines, including after a seek or playback speed change. It doesn’t capture audio or generate captions.

The [popup](extension/popup.js) and [website demo](site.js) share the same [styling code](extension/settings.js). You can open [index.html](index.html) locally to try the controls without changing your saved preferences.

### Configure online search

The [Pages Function](functions/api/subtitles.js) handles requests at `/api/subtitles`. Set `OPENSUBTITLES_KEY` or `SUBDL_KEY` as encrypted Cloudflare Pages secrets for providers authorized for your deployment. Check the [OpenSubtitles consumer program](https://www.opensubtitles.com/en/consumers) and [SubDL terms](https://subdl.com/terms) before sharing access. Keep credentials out of the extension and source tree.

The function allows the published extension origin. For unpacked testing, set `DEV_EXTENSION_ORIGIN` to `chrome-extension://` followed by the ID shown on Chrome’s Extensions page. For a separate deployment, update the service URL in [online.js](extension/online.js). Configure rate limits for the endpoint before public use. Origin checks alone cannot prevent clients outside Chrome from consuming a quota.

## Contribute

[Report a playback issue](https://github.com/Nikhiladiga/subtly/issues/new) with the service, title, timestamp, subtitle language and Chrome version. Include whether it happens in fullscreen.

To run the tests, install Node.js 22 or newer, npm, Python 3 and `unzip`. The tests use local video fixtures and a temporary Chromium profile. You don’t need a streaming account.

```sh
npm ci
npx playwright install chromium
npm test
```

Run `npm run build` to package the contents of [`extension/`](extension/) into `subtly.zip`. The ZIP is ignored by Git. Each `npm test` run builds a fresh copy, compares it with the source and loads it in Chromium.

### Publish a release

Update the version in [manifest.json](extension/manifest.json), commit the changes and push `main`. Create an annotated tag with the same version and a short description of the changes. For example, for version 0.3.1, run

```sh
git tag -a v0.3.1 -m "Describe the changes in this release."
git push origin v0.3.1
```

[GitHub Actions](https://github.com/Nikhiladiga/subtly/actions) tests pull requests and pushes to `main`. On a matching version tag, it publishes the tested ZIP to [GitHub Releases](https://github.com/Nikhiladiga/subtly/releases) and uses the tag message as release notes.

If publishing fails before the release exists, open [Test and release](https://github.com/Nikhiladiga/subtly/actions/workflows/release.yml), select **Run workflow** on `main` and enter the existing tag to retry.

Cloudflare Pages deploys the website from `main`. The Chrome Web Store release is managed separately.

---

Subtly is independent of the streaming services shown. The demo uses an original animation and score. [Font licenses for Space Grotesk and Space Mono](extension/fonts/).

## License

Subtly's code is available under the [MIT License](LICENSE). The bundled fonts have their own licenses. Platform logos and film imagery belong to their respective owners and are excluded from the MIT license.
