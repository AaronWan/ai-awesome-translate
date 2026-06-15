/**
 * Translation dispatcher — creates the right provider and calls translate().
 * Used in the background service worker.
 */

// Import all providers (loaded via importScripts in service worker)
const ProviderMap = {
  openai: OpenAIProvider,
  claude: ClaudeProvider,
  gemini: GeminiProvider,
  deepseek: DeepSeekProvider,
  qwen: QwenProvider,
  custom: CustomProvider
};

const Translator = {
  /**
   * Translate text using the active provider.
   * @param {string} text
   * @param {object} settings - full settings from Storage.getAll()
   * @returns {Promise<{result: string, error?: string}>}
   */
  async translate(text, settings) {
    const providerName = settings.provider;
    const ProviderClass = ProviderMap[providerName];

    if (!ProviderClass) {
      return { result: '', error: `Unknown provider: ${providerName}` };
    }

    const providerConfig = settings.providers[providerName] || {};
    const provider = new ProviderClass(providerConfig);

    return provider.translate(
      text,
      settings.sourceLang,
      settings.targetLang,
      settings.customPrompt
    );
  }
};
