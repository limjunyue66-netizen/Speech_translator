# Master AI Prompt — AI Multilingual Speech Translator

Use the prompt below with any AI coding assistant to generate or recreate this complete **AI Multilingual Speech Translator** web application from scratch.

---

```markdown
You are a senior full-stack frontend engineer and UI/UX designer. Build a complete, production-ready, zero-database, zero-login **AI Multilingual Speech Translator** web application that runs directly in a browser (e.g., via XAMPP/Apache at `http://localhost/Speech_translator/` or any static HTTP server) using only a user-provided **Google Gemini API Key**.

## 1. Core Architecture & Constraints
- **Tech Stack**: Pure HTML5, CSS3, and modular Vanilla JavaScript (ES6+). No database (no SQL/MySQL), no user authentication/login, no build tools required.
- **Persistence**: Store the user's Gemini API Key, Primary Model, Fallback Model, selected languages, and Auto Speak preference securely in browser `localStorage`.
- **Translation Engine**: Google Gemini REST API (`https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`).
  - Support a **Primary Model** (e.g., `gemini-3.5-flash-lite`) and an automatic **Fallback Model** (e.g., `gemini-3.1-flash-lite`). If the primary model fails (rate limit, quota exceeded, or API error), automatically retry with the fallback model.
- **Speech-to-Text (STT)**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) in continuous live-listening mode with real-time interim transcript previews.
- **Text-to-Speech (TTS)**: Browser Web Speech Synthesis API (`window.speechSynthesis`), prioritizing high-quality online/natural voices (especially Microsoft Edge Online Voices) for the target language.

## 2. Supported Languages (15 Languages)
Provide two language dropdowns (**Language A** and **Language B**) with a swap (`⇄`) button between them. Default Language A to `Chinese Simplified (简体中文)` and Language B to `English (United States)`.
Include all 15 languages:
1. English (United States) — `en-US`
2. English (United Kingdom) — `en-GB`
3. Chinese Simplified (简体中文) — `zh-CN`
4. Chinese Traditional (繁體中文) — `zh-TW`
5. Malay (Bahasa Melayu) — `ms-MY`
6. Japanese (日本語) — `ja-JP`
7. Korean (한국어) — `ko-KR`
8. Thai (ไทย) — `th-TH`
9. Indonesian (Bahasa Indonesia) — `id-ID`
10. French (Français) — `fr-FR`
11. Spanish (Español) — `es-ES`
12. German (Deutsch) — `de-DE`
13. Arabic (العربية) — `ar-SA`
14. Vietnamese (Tiếng Việt) — `vi-VN`
15. Portuguese (Português) — `pt-BR`

## 3. UI Layout & Visual Design
Design a clean, modern, light-themed interface (`#f4f6fb` background, white cards with subtle shadows, `#2563eb` primary blue accent):
- **Header Bar**:
  - Left: Blue rounded translation icon + Title **AI Multilingual Speech Translator** + Subtitle **Real-time Voice & Text Translation**.
  - Right: Three action buttons:
    - **Clear**: Clears the conversation feed and restores the welcome card.
    - **Auto Speak / Muted**: Toggles automatic TTS playback for incoming translations (blue active state for `Auto Speak`, neutral state for `Muted`).
    - **Settings**: Opens the **API & Model Settings** modal.
- **Conversation Feed (Scrollable Center Area)**:
  - **Welcome Card** (shown when feed is empty):
    - Bullet 1: Select **Language A** and **Language B** below, then tap **Start Listening** or type a message.
    - Bullet 2: Tap a direction pill (or press **Spacebar** on desktop) to switch who is speaking.
    - Bullet 3: Tap any translated card to hear it spoken aloud again.
  - **Live Interim Bubble**: Right-aligned subtle gray bubble showing live speech recognition text while the user is speaking.
  - **Input Card**: Right-aligned light-blue card (`#eaf2ff`) with uppercase `INPUT` label and the recognized/typed text.
  - **Loading Indicator**: Left-aligned white card with three animated bouncing blue dots while awaiting Gemini translation.
  - **Translation Card**: Left-aligned white card with uppercase `TRANSLATION` label, translated text, and a `Listen` button (clicking either the card or the button replays TTS).
  - **Notice Card**: Soft yellow warning card (`#fffbeb`) with uppercase `NOTICE` label for network errors, missing API key, or speech recognition notices.
- **Footer Control Panel (Sticky Bottom)**:
  - **Row 1**: Language A dropdown | Swap (`⇄`) button | Language B dropdown.
  - **Row 2**: Direction Pill 1 (`Lang B → Lang A`) | Primary Mic Button (`Start Listening` in blue / `Listening...` in pulsing red) | Direction Pill 2 (`Lang A → Lang B`). Active direction pill is highlighted in light blue.
  - **Row 3**: Text input (`Type a message to translate...`, Enter to send) | `Send` button.

## 4. API & Model Settings Modal
- **Google Gemini API Key**:
  - Displays masked saved key (e.g., `Saved key: AIza••••••••••aMg`) when configured.
  - Password input field (`Enter new API key (leave blank to keep current)`) with show/hide eye toggle.
- **Primary Model** dropdown (e.g., `gemini-2.5-flash-lite`, `gemini-2.5-flash`, `gemini-2.0-flash`, `gemini-2.0-flash-lite`).
- **Fallback Model** dropdown (`auto-used if primary fails`).
- **Actions**:
  - `Test API Connection`: Sends a minimal test request to Gemini, displays a blue `Testing Gemini API connection...` banner, then green `Connected to {model} ({ms} ms)` on success or red error details on failure.
  - `Save`: Persists settings to `localStorage` and shows `Settings saved successfully.`.

## 5. UX & Mobile Responsiveness
- **Keyboard Shortcut**: Pressing `Spacebar` on desktop (when not typing in an input/textarea or modal) toggles the active speaking direction and updates the active speech recognizer language seamlessly.
- **Responsive Mobile Layout (`<= 640px`)**:
  - Compact header buttons (icon-only or compact labels on small screens).
  - Stack the `Start Listening` button full-width above the two side-by-side direction pills.
  - Full-width responsive language selectors and compact circular send button on narrow viewports (tested cleanly at 400px width).

## 6. File Structure
Organize the project cleanly:
- `index.html`
- `css/style.css`
- `js/languages.js`
- `js/gemini.js`
- `js/speech.js`
- `js/app.js`
- `README.md`

Ensure all code, comments, identifiers, UI text, and UX copy are strictly in English, with robust error handling and zero console errors.
```
