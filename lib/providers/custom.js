/**
 * Custom OpenAI-compatible API provider.
 */
class CustomProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.baseUrl || '';
    this.model = config.model || '';
  }

  validate() {
    if (!this.apiKey) {
      return { valid: false, error: 'API Key is not configured' };
    }
    if (!this.baseUrl) {
      return { valid: false, error: 'Custom API base URL is not configured' };
    }
    if (!this.model) {
      return { valid: false, error: 'Model name is not configured' };
    }
    return { valid: true };
  }

  async translate(text, sourceLang, targetLang, customPrompt) {
    const messages = this.buildPrompt(text, sourceLang, targetLang, customPrompt);
    const validation = this.validate();
    if (!validation.valid) return { result: '', error: validation.error };

    // Ensure baseUrl doesn't end with /
    const base = this.baseUrl.replace(/\/+$/, '');
    const endpoint = base.includes('/v1/chat/completions')
      ? base
      : `${base}/v1/chat/completions`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.3
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error?.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';
      if (!content.trim()) {
        return { result: '', error: `Custom API: Empty response. Raw: ${JSON.stringify(data).slice(0, 500)}` };
      }
      return { result: content.trim() };
    } catch (e) {
      return { result: '', error: `Custom API: ${e.message}` };
    }
  }
}
