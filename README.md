# AI Multilingual Speech Translator

A modern, zero-database, zero-login real-time voice and text speech translator powered by the **Google Gemini API** and the browser **Web Speech API**. Designed with an Emerald & Teal split-studio layout for desktop and an adaptive mobile app interface for phones and tablets.

![AI Multilingual Speech Translator Preview](docs/screenshots/app-preview.jpg)

## Features
- **15 Supported Languages**: English (US/UK), Chinese Simplified, Chinese Traditional, Malay, Japanese, Korean, Thai, Indonesian, French, Spanish, German, Arabic, Vietnamese, and Portuguese.
- **Dual Voice Recognition Engines**:
  - **Browser Live Speech (Web Speech API)**: Ultra-low latency continuous recognition with smart deduplication and fast silence auto-commit.
  - **AI Audio (Gemini Direct)**: Captures raw microphone audio with hardware AGC/noise suppression/echo cancellation and VAD auto-segmentation for high accuracy across accents.
- **Text-to-Speech (TTS) with Auto Speak**: Automatically speaks translated results aloud (toggleable with **Auto Speak / Muted**), and click any translated card or its **Listen** button to replay.
- **Two-Way Conversation Controls**: Switch speaking direction via direction pills or press **Spacebar** on desktop.
- **Primary + Fallback Gemini Models**: Configure your **Google Gemini API Key**, Primary Model (`gemini-3.5-flash-lite`), and Fallback Model (`gemini-3.1-flash-lite`) in **Settings**, with a built-in **Test API Connection** latency check.
- **Persistent Chat History & Safe Clear**: Chat history persists across page reloads in `localStorage` and requires confirmation before clearing.
- **Responsive Design**: Split-studio workspace on desktop and full-screen mobile layout on phones and tablets.

## Security & Privacy
- **No hardcoded API keys**: Your Google Gemini API Key is stored strictly in your own browser's `localStorage` and is never committed to the repository.

## Quick Start
1. Clone this repository into your local web server directory (e.g., `c:\xampp\htdocs\Speech_translator`) or serve it with any static HTTP server.
2. Open `http://localhost/Speech_translator/` in **Microsoft Edge** (recommended for built-in online neural voices across all 15 languages) or **Google Chrome**.
3. Click **Settings**, enter your own **Google Gemini API Key** (free from [Google AI Studio](https://aistudio.google.com/apikey)), click **Test API Connection**, and click **Save**.
4. Select **Language A** and **Language B**, then click **Start Listening** or type a message to translate.

## Project Structure
```text
Speech_translator/
├── index.html                  # Main application layout & modals
├── css/
│   └── style.css               # Emerald & Teal Studio theme + responsive styles
├── js/
│   ├── languages.js            # 15 languages & Gemini model configurations
│   ├── gemini.js               # Gemini REST API client (text + audio + fallback)
│   ├── speech.js               # Dual-engine STT + TTS manager with deduplication
│   └── app.js                  # UI controller & localStorage persistence
├── docs/
│   └── screenshots/
│       └── app-preview.jpg     # Application screenshot
├── MASTER_AI_PROMPT.md         # Reusable Master AI Prompt
├── LICENSE                     # MIT License
└── README.md                   # Project documentation
```

## License
This project is licensed under the [MIT License](LICENSE).
