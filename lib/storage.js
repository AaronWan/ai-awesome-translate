/**
 * Storage utility for managing extension settings.
 * Works in both content scripts and background service worker.
 */
const Storage = {
  DEFAULTS: {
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
    customPrompt: '',
    pageTranslateMode: 'bilingual' // 'bilingual' | 'replace'
  },

  /**
   * Get all settings, merged with defaults.
   */
  async getAll() {
    const data = await chrome.storage.sync.get(null);
    return this._deepMerge(structuredClone(this.DEFAULTS), data);
  },

  /**
   * Get a specific setting by key.
   */
  async get(key) {
    const all = await this.getAll();
    return all[key];
  },

  /**
   * Save settings (partial update).
   */
  async set(data) {
    await chrome.storage.sync.set(data);
  },

  /**
   * Get the active provider config.
   */
  async getActiveProvider() {
    const settings = await this.getAll();
    return {
      name: settings.provider,
      config: settings.providers[settings.provider] || {},
      sourceLang: settings.sourceLang,
      targetLang: settings.targetLang,
      customPrompt: settings.customPrompt
    };
  },

  /**
   * Deep merge two objects.
   */
  _deepMerge(target, source) {
    for (const key of Object.keys(source)) {
      if (
        source[key] &&
        typeof source[key] === 'object' &&
        !Array.isArray(source[key]) &&
        target[key] &&
        typeof target[key] === 'object'
      ) {
        this._deepMerge(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    }
    return target;
  }
};

// Make available globally for content scripts (non-module context)
if (typeof globalThis !== 'undefined') {
  globalThis.TranslateStorage = Storage;
}
