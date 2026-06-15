/**
 * Popup script — quick settings and page translation trigger.
 * Uses polling (not storage events) for reliable progress updates.
 */
(async function () {
  'use strict';

  const DEFAULTS = {
    provider: 'openai',
    sourceLang: 'auto',
    targetLang: 'zh-CN',
    providers: {
      openai: { apiKey: '', model: 'gpt-4o-mini', baseUrl: '' },
      claude: { apiKey: '', model: 'claude-sonnet-4-20250514', baseUrl: '' },
      gemini: { apiKey: '', model: 'gemini-2.0-flash' },
      deepseek: { apiKey: '', model: 'deepseek-chat', baseUrl: '' },
      qwen: { apiKey: '', model: 'qwen-turbo', baseUrl: '' },
      custom: { apiKey: '', model: '', baseUrl: '' }
    }
  };

  const PROVIDER_NAMES = {
    openai: 'OpenAI',
    claude: 'Claude',
    gemini: 'Gemini',
    deepseek: 'DeepSeek',
    qwen: 'Qwen',
    custom: 'Custom'
  };

  // Load settings directly from storage
  const data = await chrome.storage.sync.get(null);
  const settings = deepMerge(structuredClone(DEFAULTS), data);

  // Display current provider info
  document.getElementById('currentProvider').textContent =
    PROVIDER_NAMES[settings.provider] || settings.provider;
  document.getElementById('currentModel').textContent =
    settings.providers[settings.provider]?.model || '-';

  // Check if API key is configured
  const currentKey = settings.providers[settings.provider]?.apiKey;
  if (!currentKey) {
    document.getElementById('noKeyWarning').style.display = 'block';
  }

  // Language selects
  const sourceLangEl = document.getElementById('sourceLang');
  const targetLangEl = document.getElementById('targetLang');
  sourceLangEl.value = settings.sourceLang;
  targetLangEl.value = settings.targetLang;

  sourceLangEl.addEventListener('change', () => {
    chrome.storage.sync.set({ sourceLang: sourceLangEl.value });
  });

  targetLangEl.addEventListener('change', () => {
    chrome.storage.sync.set({ targetLang: targetLangEl.value });
  });

  // ---- Translate page ----
  const translateBtn = document.getElementById('translatePageBtn');
  const stopBtn = document.getElementById('stopTranslateBtn');
  const statusEl = document.getElementById('translateStatus');
  const statusIcon = document.getElementById('statusIcon');
  const statusText = document.getElementById('statusText');
  const progressBar = document.getElementById('progressBar');
  const progressDetail = document.getElementById('progressDetail');

  let pollTimer = null;

  // Check if there's an ongoing translation on load
  const stored = await chrome.storage.local.get('translateProgress');
  if (stored?.translateProgress && stored.translateProgress.status === 'translating') {
    renderProgress(stored.translateProgress);
    startPolling();
  } else if (stored?.translateProgress?.status === 'done') {
    renderProgress(stored.translateProgress);
  }

  /**
   * Poll chrome.storage.local every 500ms for progress updates.
   */
  function startPolling() {
    stopPolling();
    pollTimer = setInterval(async () => {
      const result = await chrome.storage.local.get('translateProgress');
      const p = result?.translateProgress;
      if (!p) return;
      renderProgress(p);
      if (p.status === 'done' || p.status === 'stopped') {
        stopPolling();
      }
    }, 500);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function renderProgress(progress) {
    if (!progress) return;
    const { status, done, total, errors } = progress;

    if (status === 'translating') {
      translateBtn.style.display = 'none';
      stopBtn.style.display = 'flex';
      statusEl.style.display = 'block';
      statusEl.className = 'translate-status';
      statusIcon.textContent = '';
      statusIcon.className = 'status-icon spinning';
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      statusText.textContent = total > 0
        ? `Translating ${done}/${total} (${pct}%)`
        : 'Collecting blocks...';
      progressBar.style.width = `${pct}%`;
      progressDetail.textContent = errors > 0 ? `${errors} failed` : '';
    } else if (status === 'done') {
      translateBtn.style.display = 'none';
      stopBtn.style.display = 'flex';
      statusEl.style.display = 'block';
      statusEl.className = 'translate-status done';
      statusIcon.className = 'status-icon';
      statusIcon.textContent = '\u2713';
      statusText.textContent = 'Translation complete';
      progressBar.style.width = '100%';
      progressDetail.textContent = errors > 0
        ? `${total} blocks, ${errors} failed`
        : `${total} blocks translated`;
    } else if (status === 'stopped') {
      translateBtn.style.display = 'flex';
      stopBtn.style.display = 'none';
      statusEl.style.display = 'none';
    }
  }

  function openOptions() {
    chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
    window.close();
  }

  /**
   * Send message to content script and return whether it was received.
   */
  async function sendToActiveTab(message) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return false;
      return new Promise((resolve) => {
        chrome.tabs.sendMessage(tab.id, message, (response) => {
          if (chrome.runtime.lastError) {
            resolve(false);
          } else {
            resolve(!!response?.ok);
          }
        });
      });
    } catch (_) {
      return false;
    }
  }

  translateBtn.addEventListener('click', async () => {
    if (!currentKey) {
      openOptions();
      return;
    }

    // Show immediate spinner
    translateBtn.style.display = 'none';
    stopBtn.style.display = 'flex';
    statusEl.style.display = 'block';
    statusEl.className = 'translate-status';
    statusIcon.textContent = '';
    statusIcon.className = 'status-icon spinning';
    statusText.textContent = 'Connecting...';
    progressBar.style.width = '0%';
    progressDetail.textContent = '';

    const ok = await sendToActiveTab({ action: 'startPageTranslation' });

    if (!ok) {
      // Content script not loaded — need page reload
      statusEl.className = 'translate-status error';
      statusIcon.className = 'status-icon';
      statusIcon.textContent = '\u2717';
      statusText.textContent = 'Please reload the page first';
      progressDetail.textContent = 'Content script not injected';
      translateBtn.style.display = 'flex';
      stopBtn.style.display = 'none';
      return;
    }

    statusText.textContent = 'Collecting blocks...';
    startPolling();
  });

  stopBtn.addEventListener('click', async () => {
    await sendToActiveTab({ action: 'stopPageTranslation' });
    stopPolling();
    translateBtn.style.display = 'flex';
    stopBtn.style.display = 'none';
    statusEl.style.display = 'none';
    chrome.storage.local.set({ translateProgress: { status: 'stopped' } }).catch(() => {});
  });

  // Open options page
  document.getElementById('openOptions').addEventListener('click', (e) => {
    e.preventDefault();
    openOptions();
  });

  function deepMerge(target, source) {
    for (const key of Object.keys(source)) {
      if (
        source[key] && typeof source[key] === 'object' &&
        !Array.isArray(source[key]) &&
        target[key] && typeof target[key] === 'object'
      ) {
        deepMerge(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    }
    return target;
  }
})();
