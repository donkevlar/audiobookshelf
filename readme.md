<br />
<div align="center">
  <img alt="Audiobookshelf Plus Banner" src="./images/banner.svg" width="640">

  <p align="center">
    <br />
    <a href="https://github.com/donkevlar/audiobookshelf-plus-app">Android App</a>
    ·
    <a href="https://github.com/donkevlar/audiobookshelf-plus-app/releases/latest">Download Latest APK</a>
    ·
    <a href="https://github.com/donkevlar/audiobookshelf-plus/pkgs/container/audiobookshelf-plus">Docker Image (GHCR)</a>
    ·
    <a href="https://github.com/donkevlar/Unraid-Docker-Templates/blob/master/audiobookshelf-plus.xml">Unraid Template</a>
  </p>
</div>

# Audiobookshelf Plus

**Audiobookshelf Plus** is an enhanced, drop-in fork of [Audiobookshelf](https://github.com/advplyr/audiobookshelf) — a self-hosted audiobook and podcast server — built for power users who want **EPUB3 Read-Along**, **native Discord rich notification cards**, **custom branding & themes**, **customizable home shelves**, and **optimized audiobook streaming**, while remaining 100% compatible with existing Audiobookshelf libraries and both upstream and Plus Android apps.

> [!NOTE]
> **AI-Assisted Development Notice:** The additional features, UI enhancements, tests, and optimizations introduced in this **Audiobookshelf Plus** fork were developed with the assistance of AI coding tools and reviewed/tested by the maintainer. Core server and client architecture remains based on upstream [Audiobookshelf](https://github.com/advplyr/audiobookshelf).

---

## ✨ What's New in Audiobookshelf Plus

- **EPUB3 Read-Along (SMIL 3.0 Media Overlays)**
  - Dedicated per-library EPUB3 folders with automatic matching to existing audiobooks (plus a manual link & audio-offset sync modal)
  - Fast `?lite=1` audio-stripped EPUB streaming, HTTP 206 Range streaming for embedded audio, spoken-text highlighting, passage highlights, chapter picker, and speed presets
  - Per-user **EPUB3 Read-Along** permission (`epub3ReadAlong`) configurable by admins
  - Full respect for **Audiobooks Only** library mode (linked Read-Along without importing unmatched standalone EPUB3s)
- **Native Rich Discord & Webhook Notification Engine**
  - Send Bookshelf Traveler–style **Discord Embed Cards** (with cover art, clickable item links, custom accent colors, metadata fields, and a live card preview in Settings) and **Generic JSON Webhooks** directly from the server — no external bot or Apprise server required
  - Real-time audiobook events: `onBookAdded`, `onBookFinished`, and `onBookStarted` (with per-library filtering and deduplication), alongside podcast & backup events and optional Apprise support
- **Custom Branding & Themes**
  - Custom app title, subtitle, uploaded logo/icon, 12 built-in color presets, and custom hex palette support
  - Global admin defaults with optional per-user color theme overrides (accessible from Account or Customize Home)
- **Library Home Customizer**
  - Reorder, toggle, and create custom home shelves (built-in shelves, specific collections, all collections, and dynamic multi-rule filter shelves)
  - Global library defaults with optional per-user Home screen customization
- **Optimized Audiobook Streaming**
  - 65s HTTP keep-alive & streaming headers (`Accept-Ranges`, `X-Accel-Buffering: no`, private range caching), zero-DB direct-play Range hot path, lightweight 15s progress sync, atomic HLS segment writes, and faster HLS startup/seek recovery

---

## 📱 Companion Android App

Pair this server with the **[Audiobookshelf Plus Android App](https://github.com/donkevlar/audiobookshelf-plus-app)** for full EPUB3 Read-Along (streaming & offline), synced server branding & per-user themes, customizable Android Auto navigation tabs, and ExoPlayer audiobook streaming optimizations.

- **Repository:** [donkevlar/audiobookshelf-plus-app](https://github.com/donkevlar/audiobookshelf-plus-app)
- **Direct APK Download:** [Latest Android Release (APK)](https://github.com/donkevlar/audiobookshelf-plus-app/releases/latest)

*(This server also remains 100% compatible with the upstream production Audiobookshelf mobile app.)*

---

## 🐳 Quick Start (Docker & Unraid)

Multi-architecture (`linux/amd64`, `linux/arm64`) images are automatically published to GitHub Container Registry:

```yaml
services:
  audiobookshelf-plus:
    image: ghcr.io/donkevlar/audiobookshelf-plus:latest
    container_name: audiobookshelf-plus
    ports:
      - "13378:80"
    volumes:
      - /path/to/audiobooks:/audiobooks
      - /path/to/epub3:/epub3          # Optional: separate EPUB3 Read-Along folder
      - /path/to/podcasts:/podcasts    # Optional: podcasts library
      - /path/to/config:/config
      - /path/to/metadata:/metadata
    environment:
      - TZ=America/New_York
    restart: unless-stopped
```

### Unraid
Use the ready-to-install Unraid template:
- [audiobookshelf-plus.xml](https://github.com/donkevlar/Unraid-Docker-Templates/blob/master/audiobookshelf-plus.xml)

### Reverse Proxy
WebSocket support is required for live updates. If hosting under a subfolder, use `/audiobookshelf`. See upstream [reverse proxy docs](https://audiobookshelf.org/docs/category/reverse-proxy) and [library organization docs](https://audiobookshelf.org/docs/category/libraries) for standard folder structure guidance.

---

## 📚 Core Audiobookshelf Capabilities

Everything from upstream Audiobookshelf is preserved:
- Stream all audio formats on the fly (Direct Play & HLS transcoding)
- Multi-user accounts with granular permissions and per-user synced progress across devices
- Podcast search, auto-download, and open RSS feeds
- Automatic library watcher, chapter editor, metadata/cover matching, M4B merging, and metadata embedding
- Built-in eReader (`epub`, `pdf`, `cbr`, `cbz`), Chromecast support, PWA support, and automated backups

---

## 🛠️ Building from Source

Requires **Node.js 24** and **FFmpeg**:

```sh
npm ci
cd client && npm ci && npm run generate && cd ..
npm run build:server
npm test
```

---

## Attribution

Audiobookshelf Plus is based on [advplyr/audiobookshelf](https://github.com/advplyr/audiobookshelf) and licensed under GPL-3.0.
