/**
 * Options page script — provider configuration, language settings, advanced options.
 */
(async function () {
  'use strict';

  const MODELS = {
    openai: [
      { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Recommended)' },
      { value: 'gpt-4o', label: 'GPT-4o' },
      { value: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
      { value: 'gpt-4.1', label: 'GPT-4.1' },
      { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' }
    ],
    claude: [
      { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4 (Recommended)' },
      { value: 'claude-haiku-4-20250414', label: 'Claude Haiku 4' },
      { value: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
      { value: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' }
    ],
    gemini: [
      { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Recommended)' },
      { value: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite' },
      { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
      { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' }
    ],
    deepseek: [
      { value: 'deepseek-chat', label: 'DeepSeek Chat (Recommended)' },
      { value: 'deepseek-reasoner', label: 'DeepSeek Reasoner' }
    ],
    qwen: [
      { value: 'qwen-turbo', label: 'Qwen Turbo (Recommended)' },
      { value: 'qwen-plus', label: 'Qwen Plus' },
      { value: 'qwen-max', label: 'Qwen Max' }
    ],
    custom: []
  };

  const SHOW_BASE_URL = new Set(['openai', 'claude', 'deepseek', 'qwen', 'custom']);

  // DOM elements
  const providerGrid = document.getElementById('providerGrid');
  const apiKeyInput = document.getElementById('apiKey');
  const modelSelect = document.getElementById('model');
  const baseUrlInput = document.getElementById('baseUrl');
  const baseUrlGroup = document.getElementById('baseUrlGroup');
  const toggleKeyBtn = document.getElementById('toggleKey');
  const sourceLangSelect = document.getElementById('sourceLang');
  const targetLangSelect = document.getElementById('targetLang');
  const customPromptInput = document.getElementById('customPrompt');
  const keyStatus = document.getElementById('keyStatus');
  const toast = document.getElementById('saveToast');

  let currentProvider = 'openai';
  let settings = {};

  // Load settings
  settings = await new Promise((resolve) => {
    chrome.storage.sync.get(null, (data) => {
      resolve(mergeDefaults(data));
    });
  });

  function mergeDefaults(data) {
    const defaults = {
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
      },
      customPrompt: ''
    };

    const merged = { ...defaults, ...data };
    merged.providers = { ...defaults.providers };
    for (const key of Object.keys(defaults.providers)) {
      merged.providers[key] = { ...defaults.providers[key], ...(data.providers?.[key] || {}) };
    }
    return merged;
  }

  // Initialize UI
  initProviderGrid();
  loadProviderConfig(settings.provider);
  sourceLangSelect.value = settings.sourceLang;
  targetLangSelect.value = settings.targetLang;
  customPromptInput.value = settings.customPrompt || '';

  // ---- Provider Grid ----
  function initProviderGrid() {
    const cards = providerGrid.querySelectorAll('.provider-card');
    cards.forEach(card => {
      const provider = card.dataset.provider;
      const radio = card.querySelector('input[type="radio"]');

      if (provider === settings.provider) {
        card.classList.add('selected');
        radio.checked = true;
      }

      card.addEventListener('click', () => {
        cards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        radio.checked = true;
        currentProvider = provider;

        // Save current provider config before switching
        saveCurrentProviderConfig();

        settings.provider = provider;
        save({ provider });
        loadProviderConfig(provider);
      });
    });
  }

  function loadProviderConfig(provider) {
    currentProvider = provider;
    const config = settings.providers[provider] || {};

    apiKeyInput.value = config.apiKey || '';
    baseUrlInput.value = config.baseUrl || '';

    // Toggle base URL visibility
    baseUrlGroup.style.display = SHOW_BASE_URL.has(provider) ? 'block' : 'none';

    // Populate models
    populateModels(provider, config.model);

    // Reset status
    keyStatus.style.display = 'none';
    keyStatus.className = 'status';
  }

  function populateModels(provider, selectedModel) {
    modelSelect.innerHTML = '';

    const models = MODELS[provider];
    if (models && models.length > 0) {
      models.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.value;
        opt.textContent = m.label;
        modelSelect.appendChild(opt);
      });
      modelSelect.value = selectedModel || models[0].value;
    } else {
      // Custom provider: allow free text input
      const opt = document.createElement('option');
      opt.value = selectedModel || '';
      opt.textContent = selectedModel || 'Enter model name';
      modelSelect.appendChild(opt);

      // Make it editable for custom
      if (provider === 'custom') {
        modelSelect.setAttribute('contenteditable', 'true');
      }
    }
  }

  function saveCurrentProviderConfig() {
    const config = {
      apiKey: apiKeyInput.value.trim(),
      model: modelSelect.value,
      baseUrl: baseUrlInput.value.trim()
    };

    settings.providers[currentProvider] = {
      ...settings.providers[currentProvider],
      ...config
    };
  }

  // ---- Event Listeners ----

  // Auto-save on input changes
  let saveTimer = null;
  function debounceSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveCurrentProviderConfig();
      save({ providers: settings.providers });
    }, 500);
  }

  apiKeyInput.addEventListener('input', debounceSave);
  baseUrlInput.addEventListener('input', debounceSave);
  modelSelect.addEventListener('change', debounceSave);

  sourceLangSelect.addEventListener('change', () => {
    settings.sourceLang = sourceLangSelect.value;
    save({ sourceLang: settings.sourceLang });
  });

  targetLangSelect.addEventListener('change', () => {
    settings.targetLang = targetLangSelect.value;
    save({ targetLang: settings.targetLang });
  });

  customPromptInput.addEventListener('input', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      settings.customPrompt = customPromptInput.value;
      save({ customPrompt: settings.customPrompt });
    }, 500);
  });

  // Toggle API key visibility
  toggleKeyBtn.addEventListener('click', () => {
    const isPassword = apiKeyInput.type === 'password';
    apiKeyInput.type = isPassword ? 'text' : 'password';
  });

  // ---- Test Connection ----
  const ProviderClasses = {
    openai: OpenAIProvider,
    claude: ClaudeProvider,
    gemini: GeminiProvider,
    deepseek: DeepSeekProvider,
    qwen: QwenProvider,
    custom: CustomProvider
  };

  const testBtn = document.getElementById('testBtn');
  const testSpinner = document.getElementById('testSpinner');
  const testResult = document.getElementById('testResult');
  const testStatusIcon = document.getElementById('testStatusIcon');
  const testStatusText = document.getElementById('testStatusText');
  const testTime = document.getElementById('testTime');
  const testOutput = document.getElementById('testOutput');

  testBtn.addEventListener('click', async () => {
    // Ensure latest config is saved first
    saveCurrentProviderConfig();
    save({ providers: settings.providers });

    const config = settings.providers[currentProvider] || {};
    const ProviderClass = ProviderClasses[currentProvider];
    if (!ProviderClass) {
      showTestResult(false, 'Unknown provider', '', 0);
      return;
    }

    const provider = new ProviderClass(config);
    const validation = provider.validate();
    if (!validation.valid) {
      showTestResult(false, validation.error, '', 0);
      return;
    }

    // UI: loading state
    testBtn.disabled = true;
    testSpinner.style.display = 'inline-block';
    testResult.style.display = 'none';

    const targetLang = settings.targetLang || 'zh-CN';
    const testText = 'Hello, this is a test.';
    const startTime = performance.now();

    try {
      const result = await provider.translate(testText, 'en', targetLang, settings.customPrompt);
      const elapsed = Math.round(performance.now() - startTime);

      if (result.error) {
        showTestResult(false, result.error, '', elapsed);
      } else {
        showTestResult(true, 'Connection successful', `"${testText}" → "${result.result}"`, elapsed);
      }
    } catch (e) {
      const elapsed = Math.round(performance.now() - startTime);
      showTestResult(false, e.message, '', elapsed);
    } finally {
      testBtn.disabled = false;
      testSpinner.style.display = 'none';
    }
  });

  function showTestResult(ok, message, output, elapsed) {
    testResult.style.display = 'block';
    testResult.className = `test-result ${ok ? 'ok' : 'fail'}`;
    testStatusIcon.textContent = ok ? '\u2713' : '\u2717';
    testStatusText.textContent = message;
    testTime.textContent = elapsed > 0 ? `${elapsed}ms` : '';
    testOutput.textContent = output;
    testOutput.style.display = output ? 'block' : 'none';
  }

  // ---- Save ----
  function save(data) {
    chrome.storage.sync.set(data, () => {
      showToast();
    });
  }

  function showToast() {
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
  }
})();
