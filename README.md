# SubCraft Studio

**SubCraft Studio** is a browser-based YouTube subscriber growth suite that helps creators produce high-converting subscribe overlays, thumbnails, smart subscribe links, and retention scripts—100% locally in the browser with no API keys or backend required.

## Features

- **Animated Subscribe Video Maker (720p, 1080p HD & 4K UHD · MP4 & WebM)**
  - 5 customizable motion templates: *Subscribe + Bell Click*, *Shorts Spotlight Card*, *Subscriber Goal Counter*, *End-Screen Dual Layout*, and *Editorial Lower Third*.
  - Supports **16:9 YouTube Videos** and **9:16 YouTube Shorts** with Green Screen / Blue Screen chroma key or studio backdrops.
  - Synthesizes synchronized click and notification bell sound effects via the Web Audio API and exports ready-to-edit **MP4 (H.264)** and **WebM** videos plus high-resolution PNG frames.
- **Google Drive Integration**
  - Sign in with Google to save exported MP4/WebM videos, `1280 × 720` thumbnails, and QR cards directly into a dedicated **SubCraft Studio** folder in your Google Drive.
  - Browse and search your Google Drive media library to import images straight into Thumbnail Lab or as your channel avatar, with explicit confirmation before deleting any Drive file.
- **Thumbnail Lab & YouTube Feed Simulator**
  - Interactive `1280 × 720` canvas thumbnail editor with custom photo upload or Google Drive import, 4 layout templates, highlighted impact words, corner tags, pointer arrows, and contrast/saturation/scrim grading.
  - Live Desktop and Mobile **YouTube Feed Preview** (Light & Dark mode) with word-count and 60-character mobile title fit checks.
- **One-Click Subscribe Link & QR Kit**
  - Converts any YouTube channel URL, `@handle`, or channel ID into an official `?sub_confirmation=1` direct subscribe link with optional UTM campaign tracking.
  - Generates a scannable QR code, downloadable or Drive-saved **QR Subscribe Card (PNG)**, and ready-to-paste description, bio, and pinned comment snippets.
- **Growth Hooks & Upload Launch Checklist**
  - Niche-tailored opening hooks, value-timed mid-roll subscribe cues, pinned comment prompts, and end-screen bridges with inline editing.
  - Includes a local **Saved Script Library** and interactive **Upload Launch Checklist** persisted in `localStorage`.
- **YouTube Studio Analytics Projection**
  - Interactive mock YouTube Studio forecast chart comparing baseline organic growth against estimated subscriber acceleration when using SubCraft overlays, thumbnails, end screens, and smart subscribe links, with milestone ETA and CSV export.

## Quick Start (Localhost)

Requires **Node.js 18+** (no API keys or `.env` file needed).

```bash
# 1. Install dependencies
npm install

# 2. Start the local development server (open http://localhost:3000)
npm run dev

# 3. Build & preview production bundle
npm run build
npm run preview
```

## Using Exported Overlays in Your Video Editor

1. Open the **Subscribe Video** tab and customize your channel name, `@handle`, avatar, and colors.
2. Select **Green Screen** (or **Blue Screen**) under **Backdrop & Chroma Key**.
3. Pick **1080p** or **4K** and click **Export Video (.webm)**.
4. Drop the exported `.webm` file onto a track above your footage in **CapCut**, **Premiere Pro**, **DaVinci Resolve**, or **OBS** and apply a **Chroma Key** filter to remove the green background.

## Tech Stack

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4**
- **HTML5 Canvas 2D**, **MediaRecorder API**, and **Web Audio API**
- **qrcode** for scannable subscribe QR generation
- **Lucide React** icons

## Privacy & Local Storage

All rendering, audio synthesis, video recording, and QR generation happen entirely on the client side. Channel settings, saved hooks, and checklist progress are stored locally in the user's browser via `localStorage`.
https://subcraft-studio.ai.studio/
