/**
 * Google Gemini REST API client with primary + fallback model support.
 */
window.GeminiClient = (() => {
  const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

  async function callGenerateContent(apiKey, model, payload) {
    const endpoint = `${BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const apiMsg = data?.error?.message || `HTTP ${response.status} ${response.statusText}`;
      const error = new Error(apiMsg);
      error.status = response.status;
      throw error;
    }

    const text = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();

    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }

    return text;
  }

  /**
   * Translate text from sourceLang to targetLang with automatic fallback.
   */
  async function translate({ apiKey, primaryModel, fallbackModel, text, sourceLang, targetLang }) {
    if (!apiKey || !apiKey.trim()) {
      throw new Error('Gemini API key is not configured. Open Settings to add your API key.');
    }

    const systemInstruction =
      'You are a professional real-time speech translator. ' +
      'Translate the user input naturally and accurately into the target language. ' +
      'Output ONLY the translated text without quotes, explanations, romanization, or extra formatting.';

    const payload = {
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Translate the following ${sourceLang.promptName} text into ${targetLang.promptName}:\n\n${text}`
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.2
      }
    };

    try {
      const translated = await callGenerateContent(apiKey.trim(), primaryModel, payload);
      return { text: translated, modelUsed: primaryModel, usedFallback: false };
    } catch (primaryError) {
      if (fallbackModel && fallbackModel !== primaryModel) {
        try {
          const translated = await callGenerateContent(apiKey.trim(), fallbackModel, payload);
          return { text: translated, modelUsed: fallbackModel, usedFallback: true };
        } catch (fallbackError) {
          throw new Error(
            `Primary (${primaryModel}) failed: ${primaryError.message}. ` +
            `Fallback (${fallbackModel}) also failed: ${fallbackError.message}`
          );
        }
      }
      throw primaryError;
    }
  }

  /**
   * Test API connection against the selected model and measure latency in ms.
   */
  async function testConnection(apiKey, model) {
    if (!apiKey || !apiKey.trim()) {
      throw new Error('Please enter a Gemini API key first.');
    }

    const start = performance.now();
    await callGenerateContent(apiKey.trim(), model, {
      contents: [
        {
          role: 'user',
          parts: [{ text: 'Reply with OK.' }]
        }
      ],
      generationConfig: {
        maxOutputTokens: 8,
        temperature: 0
      }
    });

    const elapsedMs = Math.round(performance.now() - start);
    return { model, elapsedMs };
  }

  /**
   * Directly transcribe and translate raw microphone audio using Gemini multimodal API.
   * Returns { transcript, translation, modelUsed, usedFallback }.
   */
  async function transcribeAndTranslateAudio({
    apiKey,
    primaryModel,
    fallbackModel,
    audioBase64,
    mimeType,
    sourceLang,
    targetLang
  }) {
    if (!apiKey || !apiKey.trim()) {
      throw new Error('Gemini API key is not configured. Open Settings to add your API key.');
    }

    const systemInstruction =
      'You are a high-accuracy real-time speech recognizer and translator. ' +
      'Listen carefully to the user audio, transcribe EVERY word spoken accurately, ' +
      'and translate it naturally into the target language. ' +
      'If the audio contains only silence or background noise with no intelligible speech, ' +
      'return {"transcript":"","translation":""}. ' +
      'Respond ONLY with a valid JSON object containing exactly two string keys: "transcript" and "translation".';

    const payload = {
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `The speaker is speaking ${sourceLang.promptName} (or mixed speech). Transcribe what they say and translate it into ${targetLang.promptName}. Return JSON {"transcript":"...","translation":"..."}.`
            },
            {
              inlineData: {
                mimeType: mimeType || 'audio/webm',
                data: audioBase64
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    };

    const parseResult = (rawText) => {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        transcript: (parsed.transcript || '').trim(),
        translation: (parsed.translation || '').trim()
      };
    };

    try {
      const raw = await callGenerateContent(apiKey.trim(), primaryModel, payload);
      return { ...parseResult(raw), modelUsed: primaryModel, usedFallback: false };
    } catch (primaryError) {
      if (fallbackModel && fallbackModel !== primaryModel) {
        try {
          const raw = await callGenerateContent(apiKey.trim(), fallbackModel, payload);
          return { ...parseResult(raw), modelUsed: fallbackModel, usedFallback: true };
        } catch (fallbackError) {
          throw new Error(
            `Primary (${primaryModel}) failed: ${primaryError.message}. ` +
            `Fallback (${fallbackModel}) also failed: ${fallbackError.message}`
          );
        }
      }
      throw primaryError;
    }
  }

  return {
    translate,
    transcribeAndTranslateAudio,
    testConnection
  };
})();
