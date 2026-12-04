<br />
<div align="center">
   <img alt="Audiobookshelf Plus Banner" src="./images/banner.svg" width="640">

  <p align="center">
    <br />
    <a href="https://audiobookshelf.org/docs">Documentation</a>
    ·
    <a href="https://github.com/donkevlar/audiobookshelf-app">Mobile App</a>
    ·
    <a href="https://github.com/donkevlar/Unraid-Docker-Templates/blob/master/audiobookshelf-plus.xml">Unraid Template</a>
  </p>
</div>



# Audiobookshelf Plus

**Audiobookshelf Plus** is a drop-in fork of [Audiobookshelf](https://github.com/advplyr/audiobookshelf) — a self-hosted audiobook and podcast server — enhanced with EPUB3 Read-Along, custom branding & themes, customizable home shelves, a native rich Discord/Webhook notification engine, and optimized audiobook streaming, while staying 100% compatible with upstream Audiobookshelf libraries and mobile apps.

> [!NOTE]
> **AI-Assisted Development Notice:** The additional features, UI enhancements, tests, and optimizations introduced in this **Audiobookshelf Plus** fork were developed with the assistance of AI coding tools and reviewed/tested by the maintainer. Core server and client architecture remains based on upstream [Audiobookshelf](https://github.com/advplyr/audiobookshelf).

### ✨ What's New in Audiobookshelf Plus

- **EPUB3 Read-Along (SMIL 3.0 Media Overlays)**
  - Separate per-library EPUB3 folders with automatic matching to existing audiobooks (plus manual link/offset sync modal)
  - Fast `?lite=1` audio-stripped EPUB streaming, HTTP 206 Range streaming for embedded audio, spoken-text highlighting, passage highlights, chapter picker, and speed presets
  - Per-user **EPUB3 Read-Along** permission (`epub3ReadAlong`) configurable by admins
  - Full respect for **Audiobooks Only** library mode (linked Read-Along without importing unmatched standalone EPUB3s)
- **Native Rich Discord & Webhook Notification Engine**
  - Send rich, Bookshelf Traveler–style **Discord Embed Cards** (with cover art, clickable item links, custom accent colors, metadata fields, and live preview in Settings) and **Generic JSON Webhooks** directly from the server — no external bot or Apprise server required
  - Real-time audiobook events: `onBookAdded`, `onBookFinished`, and `onBookStarted` (with per-library filtering and deduplication), alongside existing podcast & backup events and optional Apprise support
- **Custom Branding & Themes**
  - Custom app title, subtitle, uploaded logo/icon, 12 built-in color presets, and custom hex palette support
  - Global admin defaults with optional per-user color theme overrides (accessible from Account or Customize Home)
- **Library Home Customizer**
  - Reorder, toggle, and create custom home shelves (built-in shelves, specific collections, all collections, and dynamic multi-rule filter shelves)
  - Global library defaults with optional per-user Home screen customization
- **Optimized Audiobook Streaming**
  - 65s HTTP keep-alive & streaming headers (`Accept-Ranges`, `X-Accel-Buffering: no`, private range caching), zero-DB direct-play Range hot path, lightweight 15s progress sync, atomic HLS segment writes, and faster HLS startup/seek recovery
- **Docker (GHCR) & Unraid Ready**
  - Multi-arch (`linux/amd64`, `linux/arm64`) images published to `ghcr.io/donkevlar/audiobookshelf-plus:latest`
  - Ready-to-use [Unraid Docker Template](https://github.com/donkevlar/Unraid-Docker-Templates/blob/master/audiobookshelf-plus.xml)
- **Companion Mobile App**: [Audiobookshelf Plus Mobile App](https://github.com/donkevlar/audiobookshelf-app) *(server is also 100% compatible with upstream production Audiobookshelf mobile apps)*

---

### Core Audiobookshelf Features

- Fully **open-source**, including the [android & iOS app](https://github.com/advplyr/audiobookshelf-app) _(in beta)_
- Stream all audio formats on the fly
- Search and add podcasts to download episodes w/ auto-download
- Multi-user support w/ custom permissions
- Keeps progress per user and syncs across devices
- Auto-detects library updates, no need to re-scan
- Upload books and podcasts w/ bulk upload drag and drop folders
- Backup your metadata + automated daily backups
- Progressive Web App (PWA)
- Chromecast support on the web app and android app
- Fetch metadata and cover art from several sources
- Chapter editor and chapter lookup (using [Audnexus API](https://audnex.us/))
- Merge your audio files into a single m4b
- Embed metadata and cover image into your audio files
- Basic ebook support and ereader
  - Epub, pdf, cbr, cbz
  - Send ebook to device (i.e. Kindle)
- Open RSS feeds for podcasts and audiobooks

Is there a feature you are looking for? [Suggest it](https://github.com/advplyr/audiobookshelf/issues/new/choose)

Join us on [Discord](https://discord.gg/HQgCbd6E75)

### Demo

Check out the web client demo: https://audiobooks.dev/ (thanks for hosting [@Vito0912](https://github.com/Vito0912)!)

Username/password: `demo`/`demo` (user account)

### Android App (beta)

Try it out on the [Google Play Store](https://play.google.com/store/apps/details?id=com.audiobookshelf.app)

### iOS App (beta)

**Beta is currently full. Apple has a hard limit of 10k beta testers. Updates will be posted in Discord.**

Using Test Flight: https://testflight.apple.com/join/wiic7QIW **_(beta is full)_**

<br />

<img alt="Library Screenshot" src="https://github.com/advplyr/audiobookshelf/raw/master/images/DemoLibrary.png" />

<br />

# Organizing your media

#### Directory structure and folder names are important to Audiobookshelf!

See [library docs](https://audiobookshelf.org/docs/category/libraries) for supported directory structures, folder naming conventions, and audio file metadata usage.

<br />

# Installation

See [install docs](https://audiobookshelf.org/docs/category/installation)

<br />

# Reverse Proxy Set Up

#### Important! Audiobookshelf requires a websocket connection.

#### Note: Using a subfolder is supported with no additional changes but the path must be `/audiobookshelf` (this is not changeable). See [discussion](https://github.com/advplyr/audiobookshelf/discussions/3535)

See [reverse proxy docs](https://audiobookshelf.org/docs/category/reverse-proxy)

<br />

# Contributing

See [contributing docs](https://audiobookshelf.org/docs/contributing/general/)

### Localization

Thank you to [Weblate](https://hosted.weblate.org/engage/audiobookshelf/) for hosting our localization infrastructure pro-bono. If you want to see Audiobookshelf in your language, please help us localize. Additional information on helping with the translations [here](https://www.audiobookshelf.org/faq#how-do-i-help-with-translations). <a href="https://hosted.weblate.org/engage/audiobookshelf/"> <img src="https://hosted.weblate.org/widget/audiobookshelf/abs-web-client/multi-auto.svg" alt="Translation status" /> </a>

<br />

# Run from source

This application is built using [NodeJs](https://nodejs.org/).

### Dev Container Setup

The easiest way to begin developing this project is to use a dev container. An introduction to dev containers in VSCode can be found [here](https://code.visualstudio.com/docs/devcontainers/containers).

Required Software:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [VSCode](https://code.visualstudio.com/download)

_Note, it is possible to use other container software than Docker and IDEs other than VSCode. However, this setup is more complicated and not covered here._

<div>
<details>
<summary>Install the required software on Windows with <a href=(https://docs.microsoft.com/en-us/windows/package-manager/winget/#production-recommended)>winget</a></summary>

<p>
Note: This requires a PowerShell prompt with winget installed.  You should be able to copy and paste the code block to install.  If you use an elevated PowerShell prompt, UAC will not pop up during the installs.

```PowerShell
winget install -e --id Docker.DockerDesktop; `
winget install -e --id Microsoft.VisualStudioCode
```

</p>
</details>
</div>

<div>
<details>
<summary>Install the required software on MacOS with <a href=(https://snapcraft.io/)>homebrew</a></summary>

<p>

```sh
brew install --cask docker visual-studio-code
```

</p>
</details>
</div>

<div style="padding-bottom: 1em">
<details>
<summary>Install the required software on Linux with <a href=(https://brew.sh/)>snap</a></summary>

<p>

```sh
sudo snap install docker; \
sudo snap install code --classic
```

</p>
</details>
</div>

After installing these packages, you can now install the [Remote Development](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.vscode-remote-extensionpack) extension for VSCode. After installing this extension open the command pallet (`ctrl+shift+p` or `cmd+shift+p`) and select the command `>Dev Containers: Rebuild and Reopen in Container`. This will cause the development environment container to be built and launched.

You are now ready to start development!

### Manual Environment Setup

If you don't want to use the dev container, you can still develop this project. First, you will need to install [NodeJs](https://nodejs.org/) (version 24) and [FFmpeg](https://ffmpeg.org/).

Next you will need to create a `dev.js` file in the project's root directory. This contains configuration information and paths unique to your development environment. You can find an example of this file in `.devcontainer/dev.js`.

You are now ready to build the client:

```sh
npm ci
cd client
npm ci
npm run generate
cd ..
```

### Development Commands

After setting up your development environment, either using the dev container or using your own custom environment, the following commands will help you run the server and client.

To run the server, you can use the command `npm run dev`. This will compile the server and use the client that was built when you ran `npm run generate` in the client directory or when you started the dev container. Server changes are compiled and restarted automatically. If you make changes to the client, you will need to run the command `(cd client; npm run generate)` and then restart the server. By default the client runs at `localhost:3333`, though the port can be configured in `dev.js`.

You can also build a version of the client that supports live reloading. To do this, start the server, then run the command `(cd client; npm run dev)`. This will run a separate instance of the client at `localhost:3000` that will be automatically updated as you make changes to the client.

If you are using VSCode, this project includes a couple of pre-defined targets to speed up this process. First, if you build the project (`ctrl+shift+b` or `cmd+shift+b`) it will automatically generate the client. Next, there are debug commands for running the server and client. You can view these targets using the debug panel (bring it up with (`ctrl+shift+d` or `cmd+shift+d`):

- `Debug server`—Run the server.
- `Debug client (nuxt)`—Run the client with live reload.
- `Debug server and client (nuxt)`—Runs both the preceding two debug targets.
