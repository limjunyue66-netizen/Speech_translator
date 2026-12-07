/**
 * Main application controller for AI Multilingual Speech Translator.
 */
(() => {
  const STORAGE_KEYS = {
    apiKey: 'speech_translator_gemini_api_key',
    primaryModel: 'speech_translator_primary_model',
    fallbackModel: 'speech_translator_fallback_model',
    langA: 'speech_translator_lang_a',
    langB: 'speech_translator_lang_b',
    autoSpeak: 'speech_translator_auto_speak',
    history: 'speech_translator_chat_history',
    speechMode: 'speech_translator_speech_mode'
  };

  const config = window.TRANSLATOR_CONFIG;
  const gemini = window.GeminiClient;
  const speech = window.SpeechManager;

  function getValidModel(savedModel, fallbackDefault) {
    if (savedModel && config.models.some((m) => m.id === savedModel)) {
      return savedModel;
    }
    return fallbackDefault;
  }

  function loadSavedHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  // Application state
  const state = {
    apiKey: localStorage.getItem(STORAGE_KEYS.apiKey) || '',
    primaryModel: getValidModel(localStorage.getItem(STORAGE_KEYS.primaryModel), config.defaults.primaryModel),
    fallbackModel: getValidModel(localStorage.getItem(STORAGE_KEYS.fallbackModel), config.defaults.fallbackModel),
    langA: localStorage.getItem(STORAGE_KEYS.langA) || config.defaults.langA,
    langB: localStorage.getItem(STORAGE_KEYS.langB) || config.defaults.langB,
    autoSpeak: localStorage.getItem(STORAGE_KEYS.autoSpeak) !== null
      ? localStorage.getItem(STORAGE_KEYS.autoSpeak) === 'true'
      : config.defaults.autoSpeak,
    // 'A_TO_B' or 'B_TO_A'
    direction: 'A_TO_B',
    isListening: false,
    speechMode: localStorage.getItem(STORAGE_KEYS.speechMode) || 'web-speech',
    history: loadSavedHistory()
  };

  // DOM Elements
  const els = {
    clearBtn: document.getElementById('clearBtn'),
    autoSpeakBtn: document.getElementById('autoSpeakBtn'),
    autoSpeakIconOn: document.getElementById('autoSpeakIconOn'),
    autoSpeakIconOff: document.getElementById('autoSpeakIconOff'),
    autoSpeakLabel: document.getElementById('autoSpeakLabel'),
    settingsBtn: document.getElementById('settingsBtn'),

    chatMain: document.getElementById('chatMain'),
    welcomeCard: document.getElementById('welcomeCard'),
    messagesList: document.getElementById('messagesList'),
    interimRow: document.getElementById('interimRow'),
    interimText: document.getElementById('interimText'),

    langASelect: document.getElementById('langASelect'),
    langBSelect: document.getElementById('langBSelect'),
    swapLangBtn: document.getElementById('swapLangBtn'),
    dirBtoABtn: document.getElementById('dirBtoABtn'),
    dirAtoBBtn: document.getElementById('dirAtoBBtn'),
    listenBtn: document.getElementById('listenBtn'),
    listenBtnLabel: document.getElementById('listenBtnLabel'),
    micMeter: document.getElementById('micMeter'),
    meterBars: document.querySelectorAll('#micMeter .meter-bar'),

    textForm: document.getElementById('textForm'),
    messageInput: document.getElementById('messageInput'),

    settingsModal: document.getElementById('settingsModal'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    savedKeyStatus: document.getElementById('savedKeyStatus'),
    apiKeyInput: document.getElementById('apiKeyInput'),
    toggleKeyVisBtn: document.getElementById('toggleKeyVisBtn'),
    primaryModelSelect: document.getElementById('primaryModelSelect'),
    fallbackModelSelect: document.getElementById('fallbackModelSelect'),
    speechModeSelect: document.getElementById('speechModeSelect'),
    settingsStatusBanner: document.getElementById('settingsStatusBanner'),
    testApiBtn: document.getElementById('testApiBtn'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),

    clearModal: document.getElementById('clearModal'),
    closeClearModalBtn: document.getElementById('closeClearModalBtn'),
    cancelClearBtn: document.getElementById('cancelClearBtn'),
    confirmClearBtn: document.getElementById('confirmClearBtn')
  };

  function init() {
    populateLanguageDropdowns();
    populateModelDropdowns();
    updateAutoSpeakUI();
    updateDirectionUI();
    renderSavedHistory();
    speech.setMode(state.speechMode);
    configureSpeechCallbacks();
    bindEvents();
  }

  function renderSavedHistory() {
    if (!state.history.length) return;
    state.history.forEach((item) => {
      if (item.type === 'input') {
        appendInputCard(item.text, false);
      } else if (item.type === 'translation') {
        appendTranslationCard(item.text, item.langCode, false);
      }
    });
  }

  function populateLanguageDropdowns() {
    const optionsHtml = config.languages
      .map((lang) => `<option value="${lang.code}">${lang.name}</option>`)
      .join('');

    els.langASelect.innerHTML = optionsHtml;
    els.langBSelect.innerHTML = optionsHtml;
    els.langASelect.value = state.langA;
    els.langBSelect.value = state.langB;
  }

  function populateModelDropdowns() {
    const optionsHtml = config.models
      .map((m) => `<option value="${m.id}">${m.label}</option>`)
      .join('');

    els.primaryModelSelect.innerHTML = optionsHtml;
    els.fallbackModelSelect.innerHTML = optionsHtml;
    els.primaryModelSelect.value = state.primaryModel;
    els.fallbackModelSelect.value = state.fallbackModel;
  }

  function getActiveLanguages() {
    const langAObj = config.getLanguageByCode(state.langA);
    const langBObj = config.getLanguageByCode(state.langB);

    if (state.direction === 'A_TO_B') {
      return { source: langAObj, target: langBObj };
    }
    return { source: langBObj, target: langAObj };
  }

  function updateDirectionUI() {
    const langAObj = config.getLanguageByCode(state.langA);
    const langBObj = config.getLanguageByCode(state.langB);

    els.dirBtoABtn.textContent = `${langBObj.shortName} → ${langAObj.shortName}`;
    els.dirAtoBBtn.textContent = `${langAObj.shortName} → ${langBObj.shortName}`;

    els.dirAtoBBtn.classList.toggle('active', state.direction === 'A_TO_B');
    els.dirBtoABtn.classList.toggle('active', state.direction === 'B_TO_A');

    if (state.isListening) {
      const { source } = getActiveLanguages();
      speech.setLanguage(source.code);
    }
  }

  function updateAutoSpeakUI() {
    els.autoSpeakBtn.classList.toggle('active', state.autoSpeak);
    els.autoSpeakIconOn.classList.toggle('hidden', !state.autoSpeak);
    els.autoSpeakIconOff.classList.toggle('hidden', state.autoSpeak);
    els.autoSpeakLabel.textContent = state.autoSpeak ? 'Auto Speak' : 'Muted';
    els.autoSpeakBtn.title = state.autoSpeak
      ? 'Auto Speak: ON (click to mute)'
      : 'Auto Speak: OFF (click to enable)';
  }

  function updateListeningUI(listening) {
    state.isListening = listening;
    els.listenBtn.classList.toggle('listening', listening);
    els.listenBtnLabel.textContent = listening ? 'Listening...' : 'Start Listening';
    els.listenBtn.title = listening ? 'Click to stop listening' : 'Click to start listening';
    if (els.micMeter) {
      els.micMeter.classList.toggle('hidden', !listening);
    }
  }

  function updateMicMeter(level) {
    if (!els.meterBars || !els.meterBars.length) return;
    const multipliers = [0.65, 1.0, 0.75];
    els.meterBars.forEach((bar, idx) => {
      const px = Math.max(4, Math.round(4 + level * 12 * multipliers[idx]));
      bar.style.height = `${px}px`;
    });
  }

  function configureSpeechCallbacks() {
    speech.configure({
      onInterim: (text) => {
        if (text) {
          els.interimText.textContent = text;
          els.interimRow.classList.remove('hidden');
          scrollToBottom();
        } else {
          els.interimText.textContent = '';
          els.interimRow.classList.add('hidden');
        }
      },
      onFinal: (text) => {
        handleTranslateRequest(text);
      },
      onAudioCaptured: (audioBase64, mimeType) => {
        handleAudioTranslateRequest(audioBase64, mimeType);
      },
      onStateChange: (listening) => {
        updateListeningUI(listening);
      },
      onVolume: (level) => {
        updateMicMeter(level);
      },
      onNotice: (message) => {
        appendNoticeCard(message);
      }
    });
  }

  function scrollToBottom() {
    els.chatMain.scrollTop = els.chatMain.scrollHeight;
  }

  function appendInputCard(text, persist = true) {
    if (persist) {
      state.history.push({ type: 'input', text });
      saveHistory();
    }

    const row = document.createElement('div');
    row.className = 'message-row row-right';

    const card = document.createElement('div');
    card.className = 'msg-card input-card';

    const label = document.createElement('div');
    label.className = 'card-label';
    label.textContent = 'INPUT';

    const content = document.createElement('p');
    content.className = 'card-text';
    content.textContent = text;

    card.appendChild(label);
    card.appendChild(content);
    row.appendChild(card);
    els.messagesList.appendChild(row);
    scrollToBottom();
  }

  function appendLoadingIndicator() {
    const row = document.createElement('div');
    row.className = 'message-row row-left';

    const card = document.createElement('div');
    card.className = 'loading-card';
    card.innerHTML = '<span class="loading-dot"></span><span class="loading-dot"></span><span class="loading-dot"></span>';

    row.appendChild(card);
    els.messagesList.appendChild(row);
    scrollToBottom();
    return row;
  }

  function appendTranslationCard(translatedText, targetLangCode, persist = true) {
    if (persist) {
      state.history.push({ type: 'translation', text: translatedText, langCode: targetLangCode });
      saveHistory();
    }

    const row = document.createElement('div');
    row.className = 'message-row row-left';

    const card = document.createElement('div');
    card.className = 'msg-card translation-card';
    card.title = 'Tap to hear spoken aloud';

    const label = document.createElement('div');
    label.className = 'card-label';
    label.textContent = 'TRANSLATION';

    const content = document.createElement('p');
    content.className = 'card-text';
    content.textContent = translatedText;

    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const listenAgainBtn = document.createElement('button');
    listenAgainBtn.type = 'button';
    listenAgainBtn.className = 'listen-again-btn';
    listenAgainBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
      </svg>
      Listen
    `;

    const replaySpeech = (e) => {
      e.stopPropagation();
      speech.speak(translatedText, targetLangCode);
    };

    listenAgainBtn.addEventListener('click', replaySpeech);
    card.addEventListener('click', replaySpeech);

    meta.appendChild(listenAgainBtn);
    card.appendChild(label);
    card.appendChild(content);
    card.appendChild(meta);
    row.appendChild(card);
    els.messagesList.appendChild(row);
    scrollToBottom();
  }

  function appendNoticeCard(message) {
    const row = document.createElement('div');
    row.className = 'message-row row-center';

    const card = document.createElement('div');
    card.className = 'msg-card notice-card';

    const label = document.createElement('div');
    label.className = 'card-label';
    label.textContent = 'NOTICE';

    const content = document.createElement('p');
    content.className = 'card-text';
    content.textContent = message;

    card.appendChild(label);
    card.appendChild(content);
    row.appendChild(card);
    els.messagesList.appendChild(row);
    scrollToBottom();
  }

  async function handleTranslateRequest(rawText) {
    const text = rawText.trim();
    if (!text) return;

    if (!state.apiKey) {
      appendNoticeCard('Please configure your Google Gemini API Key in Settings before translating.');
      openSettingsModal();
      return;
    }

    const { source, target } = getActiveLanguages();
    appendInputCard(text);
    const loadingRow = appendLoadingIndicator();

    try {
      const result = await gemini.translate({
        apiKey: state.apiKey,
        primaryModel: state.primaryModel,
        fallbackModel: state.fallbackModel,
        text,
        sourceLang: source,
        targetLang: target
      });

      loadingRow.remove();
      appendTranslationCard(result.text, target.code);

      if (state.autoSpeak) {
        speech.speak(result.text, target.code);
      }
    } catch (error) {
      loadingRow.remove();
      appendNoticeCard(error.message || 'Translation failed. Please check your API key and network connection.');
    }
  }

  async function handleAudioTranslateRequest(audioBase64, mimeType) {
    if (!state.apiKey) {
      appendNoticeCard('Please configure your Google Gemini API Key in Settings before using AI Audio.');
      openSettingsModal();
      return;
    }

    const { source, target } = getActiveLanguages();
    const loadingRow = appendLoadingIndicator();

    try {
      const result = await gemini.transcribeAndTranslateAudio({
        apiKey: state.apiKey,
        primaryModel: state.primaryModel,
        fallbackModel: state.fallbackModel,
        audioBase64,
        mimeType,
        sourceLang: source,
        targetLang: target
      });

      loadingRow.remove();

      if (!result.transcript && !result.translation) {
        return;
      }

      if (result.transcript) {
        appendInputCard(result.transcript);
      }

      if (result.translation) {
        appendTranslationCard(result.translation, target.code);
        if (state.autoSpeak) {
          speech.speak(result.translation, target.code);
        }
      }
    } catch (error) {
      loadingRow.remove();
      appendNoticeCard(error.message || 'Audio translation failed. Please check your API key and network connection.');
    }
  }

  function maskApiKey(key) {
    if (!key) return 'No API key saved yet.';
    if (key.length <= 8) return 'Saved key: ••••••••';
    return `Saved key: ${key.slice(0, 4)}••••••••••${key.slice(-3)}`;
  }

  function showSettingsBanner(type, message) {
    els.settingsStatusBanner.className = `status-banner ${type}`;
    els.settingsStatusBanner.textContent = message;
    els.settingsStatusBanner.classList.remove('hidden');
  }

  function hideSettingsBanner() {
    els.settingsStatusBanner.classList.add('hidden');
  }

  function openSettingsModal() {
    els.savedKeyStatus.textContent = maskApiKey(state.apiKey);
    els.apiKeyInput.value = '';
    els.apiKeyInput.type = 'password';
    els.primaryModelSelect.value = state.primaryModel;
    els.fallbackModelSelect.value = state.fallbackModel;
    if (els.speechModeSelect) {
      els.speechModeSelect.value = state.speechMode;
    }
    hideSettingsBanner();
    els.settingsModal.classList.remove('hidden');
  }

  function closeSettingsModal() {
    els.settingsModal.classList.add('hidden');
  }

  function openClearModal() {
    if (!els.messagesList.children.length && !state.history.length) {
      return;
    }
    els.clearModal.classList.remove('hidden');
  }

  function closeClearModal() {
    els.clearModal.classList.add('hidden');
  }

  function executeClearConversation() {
    speech.stopSpeaking();
    state.history = [];
    localStorage.removeItem(STORAGE_KEYS.history);
    els.messagesList.innerHTML = '';
    els.interimText.textContent = '';
    els.interimRow.classList.add('hidden');
    closeClearModal();
  }

  function bindEvents() {
    // Clear conversation (with confirmation modal)
    els.clearBtn.addEventListener('click', openClearModal);
    els.closeClearModalBtn.addEventListener('click', closeClearModal);
    els.cancelClearBtn.addEventListener('click', closeClearModal);
    els.confirmClearBtn.addEventListener('click', executeClearConversation);
    els.clearModal.addEventListener('click', (e) => {
      if (e.target === els.clearModal) {
        closeClearModal();
      }
    });

    // Toggle Auto Speak
    els.autoSpeakBtn.addEventListener('click', () => {
      state.autoSpeak = !state.autoSpeak;
      localStorage.setItem(STORAGE_KEYS.autoSpeak, String(state.autoSpeak));
      if (!state.autoSpeak) {
        speech.stopSpeaking();
      }
      updateAutoSpeakUI();
    });

    // Language selectors
    els.langASelect.addEventListener('change', () => {
      state.langA = els.langASelect.value;
      localStorage.setItem(STORAGE_KEYS.langA, state.langA);
      updateDirectionUI();
    });

    els.langBSelect.addEventListener('change', () => {
      state.langB = els.langBSelect.value;
      localStorage.setItem(STORAGE_KEYS.langB, state.langB);
      updateDirectionUI();
    });

    // Swap languages
    els.swapLangBtn.addEventListener('click', () => {
      const temp = state.langA;
      state.langA = state.langB;
      state.langB = temp;
      els.langASelect.value = state.langA;
      els.langBSelect.value = state.langB;
      localStorage.setItem(STORAGE_KEYS.langA, state.langA);
      localStorage.setItem(STORAGE_KEYS.langB, state.langB);
      updateDirectionUI();
    });

    // Direction pills
    els.dirAtoBBtn.addEventListener('click', () => {
      state.direction = 'A_TO_B';
      updateDirectionUI();
    });

    els.dirBtoABtn.addEventListener('click', () => {
      state.direction = 'B_TO_A';
      updateDirectionUI();
    });

    // Start / Stop listening
    els.listenBtn.addEventListener('click', () => {
      if (speech.getListeningState()) {
        speech.stopListening();
      } else {
        const { source } = getActiveLanguages();
        speech.startListening(source.code);
      }
    });

    // Text form submission
    els.textForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = els.messageInput.value.trim();
      if (!text) return;
      els.messageInput.value = '';
      handleTranslateRequest(text);
    });

    // Desktop Spacebar shortcut to switch speaking direction
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space') return;
      if (!els.settingsModal.classList.contains('hidden')) return;

      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
        return;
      }

      e.preventDefault();
      state.direction = state.direction === 'A_TO_B' ? 'B_TO_A' : 'A_TO_B';
      updateDirectionUI();
    });

    // Settings Modal
    els.settingsBtn.addEventListener('click', openSettingsModal);
    els.closeModalBtn.addEventListener('click', closeSettingsModal);
    els.settingsModal.addEventListener('click', (e) => {
      if (e.target === els.settingsModal) {
        closeSettingsModal();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.settingsModal.classList.contains('hidden')) {
          closeSettingsModal();
        }
        if (!els.clearModal.classList.contains('hidden')) {
          closeClearModal();
        }
      }
    });

    // Toggle API key visibility
    els.toggleKeyVisBtn.addEventListener('click', () => {
      els.apiKeyInput.type = els.apiKeyInput.type === 'password' ? 'text' : 'password';
    });

    // Test API Connection
    els.testApiBtn.addEventListener('click', async () => {
      const keyToTest = els.apiKeyInput.value.trim() || state.apiKey;
      const modelToTest = els.primaryModelSelect.value;

      if (!keyToTest) {
        showSettingsBanner('error', 'Please enter a Google Gemini API key to test.');
        return;
      }

      els.testApiBtn.disabled = true;
      showSettingsBanner('info', 'Testing Gemini API connection...');

      try {
        const { model, elapsedMs } = await gemini.testConnection(keyToTest, modelToTest);
        showSettingsBanner('success', `Connected to ${model} (${elapsedMs} ms)`);
      } catch (err) {
        showSettingsBanner('error', `Connection failed: ${err.message}`);
      } finally {
        els.testApiBtn.disabled = false;
      }
    });

    // Save Settings
    els.saveSettingsBtn.addEventListener('click', () => {
      const enteredKey = els.apiKeyInput.value.trim();
      if (enteredKey) {
        state.apiKey = enteredKey;
        localStorage.setItem(STORAGE_KEYS.apiKey, state.apiKey);
      }

      state.primaryModel = els.primaryModelSelect.value;
      state.fallbackModel = els.fallbackModelSelect.value;
      localStorage.setItem(STORAGE_KEYS.primaryModel, state.primaryModel);
      localStorage.setItem(STORAGE_KEYS.fallbackModel, state.fallbackModel);

      if (els.speechModeSelect) {
        state.speechMode = els.speechModeSelect.value;
        localStorage.setItem(STORAGE_KEYS.speechMode, state.speechMode);
        speech.setMode(state.speechMode);
      }

      els.savedKeyStatus.textContent = maskApiKey(state.apiKey);
      els.apiKeyInput.value = '';
      showSettingsBanner('success', 'Settings saved successfully.');

      setTimeout(() => {
        closeSettingsModal();
      }, 600);
    });
  }

  init();
})();
