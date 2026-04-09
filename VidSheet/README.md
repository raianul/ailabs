# VidSheet

A Chrome extension that generates structured study materials from educational video tutorials and courses using LLMs. Bring Your Own Key (BYOK) — your API keys stay local.

## Features

- **Course Sheet** — Comprehensive lesson summary with key concepts and important details
- **Vocabulary List** — Domain-specific terms with translations/definitions
- **Homework Worksheet** — Practice exercises tailored to the content type
- **Auto-Detection** — Identifies course type (language learning, software tutorial, academic lecture, etc.) and adapts output accordingly
- **PDF Export** — Professional formatted PDF with all generated materials
- **Caching** — Results cached per video so revisiting a video doesn't cost another API call
- **Educational Filtering** — Validates that videos are educational before processing

## Supported LLM Providers

| Provider | Models |
|----------|--------|
| OpenAI | gpt-4o-mini, gpt-4o, gpt-4-turbo |
| Anthropic | claude-sonnet-4-20250514, claude-haiku-4-5-20251001 |
| Google Gemini | gemini-2.0-flash, gemini-1.5-pro |
| Perplexity | sonar, sonar-pro |
| Ollama | llama3.2, mistral (local, self-hosted) |

## Installation

1. Clone or download this repository
2. Open `chrome://extensions/` in Chrome
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the `VidSheet` folder
5. Open the extension settings and configure your preferred LLM provider and API key

## Usage

1. Navigate to a YouTube educational video
2. Open the VidSheet side panel from the extension icon
3. Click one of the action buttons:
   - **Course Sheet** — Generate a lesson summary
   - **Vocabulary** — Extract key terms and definitions
   - **Homework** — Create practice exercises
4. Optionally export results as a PDF

## Architecture

```
Side Panel (UI)
    │
    │ chrome.runtime.sendMessage
    ▼
Service Worker (orchestrator, state, LLM routing)
    │
    ├──► Content Script (YouTube page bridge)
    │        │
    │        │ window.postMessage
    │        ▼
    │    Page Script (caption extraction, 3 fallback methods)
    │
    └──► LLM Provider Adapters
              ├── OpenAI
              ├── Anthropic
              ├── Gemini
              ├── Perplexity
              └── Ollama
```

## Project Structure

```
VidSheet/
├── manifest.json          # Chrome extension manifest (MV3)
├── service-worker.js      # Background orchestrator
├── content-script.js      # YouTube page content script
├── page-script.js         # Caption extraction (runs in page context)
├── page-meta.js           # Video metadata extraction
├── lib/
│   ├── llm-client.js      # Unified LLM router
│   ├── prompts.js         # Course-type-aware prompt templates
│   ├── pdf-export.js      # PDF generation
│   └── providers/
│       ├── openai.js
│       ├── anthropic.js
│       ├── gemini.js
│       ├── perplexity.js
│       └── ollama.js
├── sidepanel/             # Side panel UI
├── settings/              # Extension settings page
├── icons/                 # Extension icons
└── vendor/                # Third-party libraries (jsPDF, marked.js)
```

## Privacy

- All API keys are stored locally in `chrome.storage.local`
- No backend server — requests go directly from your browser to the LLM provider
- Video transcripts are only sent to your chosen LLM provider for processing
- See [Privacy Policy](privacy-policy.html) for full details

## Disclaimer

- VidSheet is **not affiliated with, endorsed by, or sponsored by YouTube, Google, or any video platform**
- All video content, captions, and transcripts belong to their respective creators
- Generated study materials are for **personal and educational use only**
- This extension accesses publicly available caption data from video pages

## Third-Party Libraries

- [jsPDF](https://github.com/parallax/jsPDF) — MIT License
- [marked](https://github.com/markedjs/marked) — MIT License

See [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES) for full license texts.

## License

All rights reserved.
