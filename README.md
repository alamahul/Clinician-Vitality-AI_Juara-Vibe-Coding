# Clinician Vitality AI

![Banner](https://ai.google.dev/static/site-assets/images/share-ais-513315318.png)

## Overview
A **Burnout Early Warning System** for clinicians, leveraging AI to monitor and predict vitality metrics. This web application provides real‑time insights, alerts, and recommendations to help healthcare professionals maintain well‑being.

## Features
- **Vitality Dashboard**: Visualize key health indicators.
- **Early Warning Alerts**: AI‑powered predictions of burnout risk.
- **Personalized Recommendations**: Tailored actions to improve well‑being.
- **Secure & Private**: All data processed locally; no external storage.

## Tech Stack
- **Frontend**: Vite + TypeScript, React, Tailwind‑like custom CSS for premium UI.
- **Backend**: Node.js with TypeScript (`server.ts`).
- **AI**: Gemini API (set via `GEMINI_API_KEY`).

## Prerequisites
- Node.js (v18+)
- npm
- Gemini API key (add to `.env.local` as `GEMINI_API_KEY`)

## Setup & Development
```bash
# Clone the repo (if not already)
git clone <repo-url>
cd clinician-vitality-ai

# Install dependencies
npm install

# Create .env.local
cp .env.example .env.local
# Edit .env.local and set your Gemini API key

# Run the development server
npm run dev
```
Open <http://localhost:3000> in your browser.

## Production Build
```bash
npm run build
# Serve the `dist` folder with any static server
```

## License
MIT © 2026 Clinician Vitality AI Team

---
*Generated with ❤️ by Antigravity AI*
