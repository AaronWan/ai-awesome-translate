/**
 * Alibaba Qwen (通义千问) provider (OpenAI-compatible API).
 */
class QwenProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode';
    this.model = config.model || 'qwen-turbo';
  }

  async translate(text, sourceLang, targetLang, customPrompt) {
    const messages = this.buildPrompt(text, sourceLang, targetLang, customPrompt);
    const validation = this.validate();
    if (!validation.valid) return { result: '', error: validation.error };

    try {
      const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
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
        return { result: '', error: `Qwen: Empty response. Raw: ${JSON.stringify(data).slice(0, 500)}` };
      }
      return { result: content.trim() };
    } catch (e) {
      return { result: '', error: `Qwen: ${e.message}` };
    }
  }
}
