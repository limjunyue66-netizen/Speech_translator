/**
 * Dual-engine Speech Manager:
 * 1. 'gemini-audio': MediaRecorder + AudioContext VAD (Voice Activity Detection)
 *    Captures raw microphone audio with AGC/NS/AEC and sends utterances directly to Gemini.
 * 2. 'web-speech': Browser Web Speech API (SpeechRecognition) without getUserMedia lock conflicts.
 */
window.SpeechManager = (() => {
  const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  let mode = 'web-speech'; // 'web-speech' (ultra-low latency) | 'gemini-audio'
  let isListening = false;
  let shouldKeepListening = false;
  let isSpeakingTts = false;
  let currentLang = 'zh-CN';

  // Web Speech API state
  let recognition = null;
  let lastInterim = '';
  let interimCommitTimer = null;
  let lastCommittedNorm = '';
  let lastCommittedAt = 0;

  // Gemini Audio (VAD + MediaRecorder) state
  let micStream = null;
  let audioContext = null;
  let analyser = null;
  let vadRafId = null;
  let mediaRecorder = null;
  let audioChunks = [];
  let speechDetected = false;
  let silenceStartTs = 0;
  let utteranceStartTs = 0;
  let activeMimeType = 'audio/webm';

  const VAD_VOLUME_THRESHOLD = 0.045;
  const SILENCE_COMMIT_MS = 650;
  const MIN_SPEECH_MS = 250;
  const MAX_UTTERANCE_MS = 15000;
  const WEB_SPEECH_FAST_COMMIT_MS = 650;

  let callbacks = {
    onInterim: () => {},
    onFinal: () => {},
    onAudioCaptured: () => {},
    onStateChange: () => {},
    onVolume: () => {},
    onNotice: () => {}
  };

  // Preload TTS voices
  let availableVoices = [];
  function loadVoices() {
    if (!('speechSynthesis' in window)) return;
    availableVoices = window.speechSynthesis.getVoices() || [];
  }

  if ('speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  function configure(nextCallbacks) {
    callbacks = { ...callbacks, ...nextCallbacks };
  }

  function setMode(nextMode) {
    const valid = nextMode === 'web-speech' ? 'web-speech' : 'gemini-audio';
    if (valid === mode) return;
    const wasListening = shouldKeepListening || isListening;
    if (wasListening) {
      stopListening();
    }
    mode = valid;
    if (wasListening) {
      startListening(currentLang);
    }
  }

  function pickSupportedMimeType() {
    if (typeof MediaRecorder === 'undefined') return 'audio/webm';
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus'
    ];
    for (const type of candidates) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return '';
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function startRecorderSegment() {
    if (!micStream || !shouldKeepListening) return;
    audioChunks = [];
    speechDetected = false;
    silenceStartTs = 0;
    utteranceStartTs = Date.now();

    try {
      const options = activeMimeType ? { mimeType: activeMimeType } : undefined;
      mediaRecorder = new MediaRecorder(micStream, options);
    } catch (e) {
      mediaRecorder = new MediaRecorder(micStream);
    }

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        audioChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = async () => {
      const chunks = audioChunks;
      const hadSpeech = speechDetected;
      audioChunks = [];
      speechDetected = false;
      callbacks.onInterim('');

      if (hadSpeech && chunks.length > 0) {
        const blob = new Blob(chunks, { type: activeMimeType || 'audio/webm' });
        if (blob.size > 1500) {
          try {
            const base64 = await blobToBase64(blob);
            callbacks.onAudioCaptured(base64, blob.type || 'audio/webm');
          } catch (err) {
            callbacks.onNotice(`Failed to process recorded audio: ${err.message}`);
          }
        }
      }

      if (shouldKeepListening && mode === 'gemini-audio') {
        startRecorderSegment();
      }
    };

    mediaRecorder.start(250);
  }

  async function startGeminiAudioMode() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      callbacks.onNotice('Direct AI Audio recording is not supported in this browser. Switching to Browser Live Speech.');
      mode = 'web-speech';
      return startWebSpeechMode();
    }

    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
    } catch (err) {
      shouldKeepListening = false;
      callbacks.onStateChange(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        callbacks.onNotice('Microphone access was denied. Please allow microphone permission in your browser and try again.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        callbacks.onNotice('No microphone was found. Please connect a microphone and try again.');
      } else {
        callbacks.onNotice(`Unable to access microphone: ${err.message}`);
      }
      return false;
    }

    activeMimeType = pickSupportedMimeType();
    isListening = true;
    callbacks.onStateChange(true);

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
      const source = audioContext.createMediaStreamSource(micStream);
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const monitorLoop = () => {
        if (!analyser || !shouldKeepListening || mode !== 'gemini-audio') {
          callbacks.onVolume(0);
          return;
        }

        analyser.getByteTimeDomainData(dataArray);
        let sumSquares = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const v = (dataArray[i] - 128) / 128;
          sumSquares += v * v;
        }
        const rms = Math.sqrt(sumSquares / dataArray.length);
        const level = Math.min(1, rms * 6.0);
        callbacks.onVolume(isSpeakingTts ? 0 : level);

        if (!isSpeakingTts) {
          const now = Date.now();
          if (level >= VAD_VOLUME_THRESHOLD) {
            if (!speechDetected) {
              speechDetected = true;
              utteranceStartTs = now;
              callbacks.onInterim('Listening to your voice...');
            }
            silenceStartTs = 0;
          } else if (speechDetected) {
            if (!silenceStartTs) {
              silenceStartTs = now;
            }
            const silenceDuration = now - silenceStartTs;
            const utteranceDuration = now - utteranceStartTs;

            if (silenceDuration >= SILENCE_COMMIT_MS && utteranceDuration >= MIN_SPEECH_MS) {
              if (mediaRecorder && mediaRecorder.state === 'recording') {
                mediaRecorder.stop();
              }
            }
          }

          if (speechDetected && now - utteranceStartTs >= MAX_UTTERANCE_MS) {
            if (mediaRecorder && mediaRecorder.state === 'recording') {
              mediaRecorder.stop();
            }
          }
        }

        vadRafId = requestAnimationFrame(monitorLoop);
      };

      monitorLoop();
    }

    startRecorderSegment();
    return true;
  }

  function stopGeminiAudioMode() {
    if (vadRafId) {
      cancelAnimationFrame(vadRafId);
      vadRafId = null;
    }
    callbacks.onVolume(0);

    if (mediaRecorder && mediaRecorder.state === 'recording') {
      try {
        mediaRecorder.stop();
      } catch (e) {
        // Ignore stop errors
      }
    }
    mediaRecorder = null;

    if (audioContext) {
      audioContext.close().catch(() => {});
      audioContext = null;
      analyser = null;
    }

    if (micStream) {
      micStream.getTracks().forEach((track) => track.stop());
      micStream = null;
    }
  }

  // --- Web Speech API Mode (No getUserMedia lock conflict) ---
  function clearInterimTimer() {
    if (interimCommitTimer) {
      clearTimeout(interimCommitTimer);
      interimCommitTimer = null;
    }
  }

  function normalizeForDedup(text) {
    return (text || '')
      .toLowerCase()
      .replace(/[\s\p{P}\p{S}]+/gu, '');
  }

  function commitFinalOnce(text) {
    const trimmed = (text || '').trim();
    if (!trimmed || isSpeakingTts) return false;

    const norm = normalizeForDedup(trimmed);
    const now = Date.now();
    if (norm && norm === lastCommittedNorm && now - lastCommittedAt < 4000) {
      return false;
    }

    lastCommittedNorm = norm;
    lastCommittedAt = now;
    callbacks.onFinal(trimmed);
    return true;
  }

  function flushWebSpeechInterim() {
    clearInterimTimer();
    if (lastInterim && !isSpeakingTts) {
      const text = lastInterim;
      lastInterim = '';
      callbacks.onInterim('');
      commitFinalOnce(text);
    } else {
      lastInterim = '';
      callbacks.onInterim('');
    }
  }

  function createWebRecognizer() {
    if (!SpeechRecognitionAPI) return null;

    const rec = new SpeechRecognitionAPI();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang = currentLang;

    rec.onstart = () => {
      isListening = true;
      callbacks.onStateChange(true);
    };

    rec.onresult = (event) => {
      if (isSpeakingTts) return;

      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      const trimmedInterim = interimTranscript.trim();
      const trimmedFinal = finalTranscript.trim();

      if (trimmedFinal) {
        clearInterimTimer();
        lastInterim = '';
        callbacks.onInterim('');
        commitFinalOnce(trimmedFinal);
      } else if (trimmedInterim) {
        const interimNorm = normalizeForDedup(trimmedInterim);
        if (interimNorm && interimNorm === lastCommittedNorm && Date.now() - lastCommittedAt < 4000) {
          return;
        }
        lastInterim = trimmedInterim;
        callbacks.onInterim(trimmedInterim);
        clearInterimTimer();
        interimCommitTimer = setTimeout(() => {
          flushWebSpeechInterim();
          if (recognition && shouldKeepListening && mode === 'web-speech') {
            try {
              recognition.stop();
            } catch (e) {
              // Ignore stop errors
            }
          }
        }, WEB_SPEECH_FAST_COMMIT_MS);
      }
    };

    rec.onerror = (event) => {
      const err = event.error;
      if (err === 'no-speech' || err === 'aborted') return;

      if (err === 'not-allowed' || err === 'service-not-allowed') {
        shouldKeepListening = false;
        isListening = false;
        callbacks.onStateChange(false);
        callbacks.onNotice('Microphone access was denied. Please allow microphone permission in your browser.');
        return;
      }

      if (err === 'network') {
        shouldKeepListening = false;
        isListening = false;
        callbacks.onStateChange(false);
        callbacks.onNotice('Browser speech recognition needs an internet connection, or switch to AI Audio in Settings.');
        return;
      }

      callbacks.onNotice(`Speech recognition error: ${err}`);
    };

    rec.onend = () => {
      isListening = false;
      flushWebSpeechInterim();

      if (shouldKeepListening && mode === 'web-speech') {
        setTimeout(() => {
          if (!shouldKeepListening || mode !== 'web-speech') return;
          try {
            recognition = createWebRecognizer();
            recognition.start();
          } catch (e) {
            shouldKeepListening = false;
            callbacks.onStateChange(false);
          }
        }, 20);
      } else {
        callbacks.onStateChange(false);
      }
    };

    return rec;
  }

  function startWebSpeechMode() {
    if (!SpeechRecognitionAPI) {
      callbacks.onNotice('Browser Live Speech is not supported here. Please switch to AI Audio in Settings.');
      shouldKeepListening = false;
      callbacks.onStateChange(false);
      return false;
    }

    if (recognition) {
      try {
        recognition.onend = null;
        recognition.abort();
      } catch (e) {
        // Ignore
      }
    }

    try {
      recognition = createWebRecognizer();
      recognition.start();
      return true;
    } catch (e) {
      shouldKeepListening = false;
      callbacks.onStateChange(false);
      callbacks.onNotice(`Unable to start speech recognition: ${e.message}`);
      return false;
    }
  }

  function stopWebSpeechMode() {
    flushWebSpeechInterim();
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch (e) {
        // Ignore
      }
      recognition = null;
    }
  }

  // --- Public Controls ---
  async function startListening(langCode) {
    currentLang = langCode;
    shouldKeepListening = true;

    if (mode === 'gemini-audio') {
      return startGeminiAudioMode();
    }
    return startWebSpeechMode();
  }

  function stopListening() {
    shouldKeepListening = false;
    isListening = false;
    stopGeminiAudioMode();
    stopWebSpeechMode();
    callbacks.onInterim('');
    callbacks.onStateChange(false);
  }

  function setLanguage(langCode) {
    currentLang = langCode;
    if (shouldKeepListening && mode === 'web-speech') {
      flushWebSpeechInterim();
      startWebSpeechMode();
    }
  }

  function getListeningState() {
    return shouldKeepListening || isListening;
  }

  // --- TTS ---
  function pickBestVoice(langCode) {
    if (!availableVoices.length) {
      loadVoices();
    }
    const normalized = langCode.toLowerCase();
    const baseLang = normalized.split('-')[0];
    const exactMatches = availableVoices.filter((v) => v.lang.toLowerCase() === normalized);
    const prefixMatches = availableVoices.filter((v) => v.lang.toLowerCase().startsWith(`${baseLang}-`) || v.lang.toLowerCase() === baseLang);
    const pool = exactMatches.length ? exactMatches : prefixMatches;
    if (!pool.length) return null;

    const naturalVoice = pool.find((v) => /online|natural|neural/i.test(v.name));
    if (naturalVoice) return naturalVoice;
    const googleVoice = pool.find((v) => /google/i.test(v.name));
    if (googleVoice) return googleVoice;
    return pool[0];
  }

  function speak(text, langCode) {
    if (!('speechSynthesis' in window) || !text) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    utterance.rate = 1.0;

    const voice = pickBestVoice(langCode);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onstart = () => {
      isSpeakingTts = true;
    };

    const releaseGuard = () => {
      setTimeout(() => {
        isSpeakingTts = false;
      }, 150);
    };

    utterance.onend = releaseGuard;
    utterance.onerror = releaseGuard;

    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    isSpeakingTts = false;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  return {
    configure,
    setMode,
    startListening,
    stopListening,
    setLanguage,
    getListeningState,
    speak,
    stopSpeaking
  };
})();
