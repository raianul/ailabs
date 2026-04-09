# YouTube Study Buddy - Chrome Extension Implementation Plan

## Context

Build a Chrome Extension that works on **any tutorial/course video** on YouTube (language courses, software tutorials, tool demos, etc.). When activated, it extracts captions, sends them to an LLM, and generates structured study materials. The extension is **BYOK (Bring Your Own Key)** — users choose their LLM provider and supply their own API key, or use a local Ollama instance.

---

## Core Features

1. **Auto-detect course type** from video title + transcript content (German A1, Python tutorial, etc.)
2. **Generate 3 sections** tailored to the detected course type:
   - **Course Sheet** — lesson summary with key concepts
   - **Vocabulary / Key Terms** — domain-specific terminology (German→English for language courses, technical terms with definitions for software courses, etc.)
   - **Homework / Practice Worksheet** — exercises based on the lesson
3. **BYOK LLM Settings** — supports OpenAI, Anthropic (Claude), Google Gemini, and local Ollama
4. **Side Panel UI** with tabbed display
5. **PDF Export** for each section

---

## File Structure

```
youtube-study-buddy/
├── manifest.json                # Extension manifest (MV3)
├── service-worker.js            # Background service worker (orchestrator)
├── content-script.js            # Injected into YouTube pages, extracts captions
├── sidepanel/
│   ├── sidepanel.html           # Side panel HTML shell
│   ├── sidepanel.css            # Styling
│   └── sidepanel.js             # Tab switching, display, PDF triggers
├── settings/
│   ├── settings.html            # Settings page for LLM provider config
│   ├── settings.css             # Settings styling
│   └── settings.js              # Settings logic, save/load from chrome.storage
├── lib/
│   ├── llm-client.js            # Unified LLM client (routes to correct provider)
│   ├── providers/
│   │   ├── openai.js            # OpenAI API adapter
│   │   ├── anthropic.js         # Anthropic Claude API adapter
│   │   ├── gemini.js            # Google Gemini API adapter
│   │   └── ollama.js            # Local Ollama adapter
│   ├── prompts.js               # LLM prompt templates (auto-adapts to course type)
│   ├── caption-extractor.js     # YouTube caption extraction (used by content-script)
│   └── pdf-export.js            # PDF generation
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── vendor/
    ├── jspdf.umd.min.js         # PDF generation library
    └── marked.min.js            # Markdown to HTML renderer
```

---

## Key Design Decisions

### 1. BYOK - LLM Provider Architecture

**Settings Page** (`settings/settings.html`) — accessible via right-click extension icon > "Options":
- Dropdown: Provider selection (OpenAI, Anthropic, Gemini, Ollama)
- Text input: API Key (hidden/masked, stored in `chrome.storage.local`)
- Text input: Model name (with sensible defaults per provider)
- For Ollama: URL input (default `http://localhost:11434`)
- "Test Connection" button to verify the config works
- Stored config shape:

```javascript
{
  provider: "openai" | "anthropic" | "gemini" | "ollama",
  apiKey: "sk-...",          // not needed for Ollama
  model: "gpt-4o-mini",     // default varies by provider
  baseUrl: "http://localhost:11434"  // only for Ollama
}
```

**Default models per provider:**
- OpenAI: `gpt-4o-mini`
- Anthropic: `claude-sonnet-4-20250514`
- Gemini: `gemini-2.0-flash`
- Ollama: `llama3.2:latest`

**Unified LLM Client** (`lib/llm-client.js`):
- Reads config from `chrome.storage.local`
- Routes to the correct provider adapter
- Each adapter implements: `async generate(systemPrompt, userPrompt) → string`
- Handles errors uniformly (auth failures, rate limits, connection issues)

### 2. Auto-Detection of Course Type

Instead of hardcoding "German A1", the first LLM call analyzes the video title + first ~500 words of transcript and returns a JSON classification:

```javascript
const DETECT_PROMPT = `Analyze this video title and transcript excerpt. Respond with ONLY a JSON object:
{
  "courseType": "language_learning" | "software_tutorial" | "tool_demo" | "academic_lecture" | "general",
  "subject": "German A1" | "Python" | "Figma" | "Biology" | etc.,
  "language": "de" | "en" | "es" | etc. (source language of the content),
  "targetLanguage": "en" (if language learning, what's the learner's language)
}`;
```

The prompts for course sheet, vocabulary, and homework then **adapt** based on this classification:
- **Language course** → vocabulary table has source→target translations, homework has translation exercises
- **Software tutorial** → vocabulary becomes "Key Terms & Concepts", homework becomes "Practice Tasks"
- **General** → vocabulary becomes "Key Terms", homework becomes "Review Questions"

### 3. Caption Extraction (unchanged)

- **Primary**: Inject script to read `ytInitialPlayerResponse.captions.playerCaptionsTracklistRenderer.captionTracks`
- **Fallback**: Regex scan page HTML for `"captionTracks"` JSON
- Select best available caption track (prefer manual captions over auto-generated)
- Fetch timedtext XML from `baseUrl`, parse with DOMParser, join into plain text
- Also extract video title from the page

### 4. Adaptive Prompts (`lib/prompts.js`)

Each prompt template receives `courseType` and `subject` from the detection step:

**Course Sheet** — always includes:
- Lesson summary
- Key concepts with explanations
- Important examples from the lesson
- Quick reference summary

**Vocabulary / Key Terms** — adapts:
- Language courses: `| Source Language | Target Language | Example |`
- Software: `| Term | Definition | Context |`
- General: `| Key Term | Explanation |`

**Homework / Practice** — adapts:
- Language courses: fill-in-blanks, translations both ways, matching, sentence building
- Software: hands-on tasks, code challenges, configuration exercises
- General: comprehension questions, short answer, apply-what-you-learned scenarios

### 5. Side Panel UI

- **Header**: Video title + detected course type badge (e.g., "Language: German A1")
- **Generate button**: "Generate Study Materials"
- **3 tabs**: Course Sheet | Vocabulary | Homework
- **Each tab**: content area (rendered Markdown) + "Export PDF" button
- **Settings link**: gear icon in header → opens settings page
- **Loading state**: spinner + status text ("Detecting course type...", "Generating vocabulary...", etc.)
- **First-run state**: If no LLM provider configured, show setup prompt with link to settings

### 6. Service Worker Flow

```
1. Side Panel clicks "Generate"
2. Service Worker → Content Script: "EXTRACT_CAPTIONS"
3. Content Script → Service Worker: { transcript, videoTitle }
4. Service Worker → LLM: Detect course type (small call)
5. Service Worker → LLM: Generate Course Sheet
6. Service Worker → Side Panel: SECTION_READY (course-sheet)
7. Service Worker → LLM: Generate Vocabulary
8. Service Worker → Side Panel: SECTION_READY (vocabulary)
9. Service Worker → LLM: Generate Homework
10. Service Worker → Side Panel: SECTION_READY (homework) + ALL_COMPLETE
```

Each section is sent to the side panel as soon as it's ready (progressive display).

### 7. PDF Export

- Uses jsPDF with `doc.html()` method for Unicode support (handles umlauts, special chars)
- Renders from the DOM content already displayed in the side panel
- A4 format, includes video title and generation date

---

## manifest.json

```json
{
  "manifest_version": 3,
  "name": "YouTube Study Buddy",
  "version": "1.0.0",
  "description": "Generate study materials from any YouTube tutorial or course using your own LLM",
  "permissions": ["sidePanel", "activeTab", "scripting", "storage"],
  "host_permissions": [
    "https://www.youtube.com/*",
    "http://localhost:*/*",
    "https://api.openai.com/*",
    "https://api.anthropic.com/*",
    "https://generativelanguage.googleapis.com/*"
  ],
  "background": {
    "service_worker": "service-worker.js"
  },
  "content_scripts": [
    {
      "matches": ["https://www.youtube.com/watch*"],
      "js": ["content-script.js"],
      "run_at": "document_idle"
    }
  ],
  "side_panel": {
    "default_path": "sidepanel/sidepanel.html"
  },
  "options_page": "settings/settings.html",
  "action": {
    "default_icon": { "16": "icons/icon16.png", "48": "icons/icon48.png", "128": "icons/icon128.png" },
    "default_title": "YouTube Study Buddy"
  },
  "icons": { "16": "icons/icon16.png", "48": "icons/icon48.png", "128": "icons/icon128.png" }
}
```

---

## LLM Provider Adapters

Each adapter in `lib/providers/` exports a single `generate(config, systemPrompt, userPrompt)` function:

**OpenAI** (`openai.js`):
```javascript
POST https://api.openai.com/v1/chat/completions
Headers: Authorization: Bearer ${apiKey}
Body: { model, messages: [{role:"system",...}, {role:"user",...}], temperature: 0.3 }
Return: response.choices[0].message.content
```

**Anthropic** (`anthropic.js`):
```javascript
POST https://api.anthropic.com/v1/messages
Headers: x-api-key: ${apiKey}, anthropic-version: 2023-06-01, anthropic-dangerous-direct-browser-access: true
Body: { model, system, messages: [{role:"user",...}], max_tokens: 4096, temperature: 0.3 }
Return: response.content[0].text
```

**Gemini** (`gemini.js`):
```javascript
POST https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}
Body: { systemInstruction: {parts:[{text:systemPrompt}]}, contents: [{parts:[{text:userPrompt}]}] }
Return: response.candidates[0].content.parts[0].text
```

**Ollama** (`ollama.js`):
```javascript
POST ${baseUrl}/api/chat
Body: { model, messages: [{role:"system",...},{role:"user",...}], stream: false, options: {temperature:0.3} }
Return: response.message.content
```

---

## Build Order

### Phase 1: Skeleton
- `manifest.json`, placeholder icons, empty `service-worker.js`, basic `sidepanel.html`
- Load in Chrome, verify side panel opens on icon click

### Phase 2: Settings Page
- `settings/settings.html` + `settings.css` + `settings.js`
- Provider dropdown, API key input, model input, Ollama URL input
- Save/load from `chrome.storage.local`
- "Test Connection" button

### Phase 3: LLM Client & Providers
- `lib/providers/openai.js`, `anthropic.js`, `gemini.js`, `ollama.js`
- `lib/llm-client.js` — unified router
- Test with a hardcoded prompt

### Phase 4: Caption Extraction
- `content-script.js` with dual extraction strategy
- Transcript fetch from timedtext XML
- Message passing to service worker

### Phase 5: Prompts & Orchestration
- `lib/prompts.js` — detection prompt + adaptive templates
- `service-worker.js` — full orchestration flow
- Progressive section delivery to side panel

### Phase 6: Side Panel UI
- `sidepanel.js` — tabs, rendering, message handling
- Download `vendor/marked.min.js` for Markdown rendering
- Loading states, error states, first-run setup prompt

### Phase 7: PDF Export
- Download `vendor/jspdf.umd.min.js`
- `lib/pdf-export.js` with `doc.html()` approach
- Wire up export buttons

### Phase 8: Polish
- YouTube SPA navigation handling (`yt-navigate-finish` event)
- Cache results in `chrome.storage.local` per video ID
- Service worker keep-alive heartbeat
- Error handling for all edge cases

---

## Testing Checklist

- [ ] Extension loads in Chrome without errors
- [ ] Settings page: can configure each provider and test connection
- [ ] Side panel opens on icon click
- [ ] Shows setup prompt if no LLM configured
- [ ] Extracts captions from a YouTube video
- [ ] Auto-detects course type correctly (test with German lesson + coding tutorial)
- [ ] Generates appropriate Course Sheet for detected type
- [ ] Generates appropriate Vocabulary/Key Terms for detected type
- [ ] Generates appropriate Homework/Practice for detected type
- [ ] Sections appear progressively as they're generated
- [ ] PDF export works with correct formatting and special characters
- [ ] Works across YouTube SPA navigation
- [ ] Cached results restore on re-open
- [ ] Graceful errors: no captions, LLM down, invalid API key
