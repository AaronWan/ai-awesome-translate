/**
 * Base class for all LLM providers.
 */
class BaseProvider {
  constructor(config) {
    this.apiKey = config.apiKey || '';
    this.model = config.model || '';
    this.baseUrl = config.baseUrl || '';
  }

  /**
   * Build the translation prompt.
   */
  buildPrompt(text, sourceLang, targetLang, customPrompt) {
    if (customPrompt) {
      return customPrompt
        .replace('{{text}}', text)
        .replace('{{sourceLang}}', sourceLang)
        .replace('{{targetLang}}', targetLang);
    }

    const sourceDesc = sourceLang === 'auto' ? 'the source language (auto-detect)' : sourceLang;
    return [
      {
        role: 'system',
        content: `You are a professional translator. Translate the following text from ${sourceDesc} to ${targetLang}. Rules:\n1. Output ONLY the translated text, no explanations.\n2. Preserve the original formatting (line breaks, markdown, etc.).\n3. Keep proper nouns, brand names, and code unchanged.\n4. Use natural, fluent expressions in the target language.`
      },
      {
        role: 'user',
        content: text
      }
    ];
  }

  /**
   * Translate text. Must be implemented by subclasses.
   * @returns {Promise<{result: string, error?: string}>}
   */
  async translate(text, sourceLang, targetLang, customPrompt) {
    throw new Error('translate() must be implemented by subclass');
  }

  /**
   * Validate that the provider is configured.
   */
  validate() {
    if (!this.apiKey) {
      return { valid: false, error: 'API Key is not configured' };
    }
    return { valid: true };
  }
}
