/**
 * Anthropic Claude provider.
 */
class ClaudeProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = (config.baseUrl || 'https://api.anthropic.com').replace(/\/+$/, '');
    this.model = config.model || 'claude-sonnet-4-20250514';
  }

  async translate(text, sourceLang, targetLang, customPrompt) {
    const messages = this.buildPrompt(text, sourceLang, targetLang, customPrompt);
    const validation = this.validate();
    if (!validation.valid) return { result: '', error: validation.error };

    const systemMsg = messages.find(m => m.role === 'system')?.content || '';
    const userMsgs = messages.filter(m => m.role !== 'system');

    try {
      const endpoint = this.baseUrl.includes('/v1/messages')
        ? this.baseUrl
        : `${this.baseUrl}/v1/messages`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 4096,
          system: systemMsg,
          messages: userMsgs.map(m => ({ role: m.role, content: m.content }))
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error?.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      // Extract text from multiple possible response formats:
      // 1. Anthropic extended thinking: content array may contain {type:"thinking",...} + {type:"text", text:"..."}
      // 2. Anthropic native: content[0].text
      // 3. OpenAI-compatible proxy: choices[0].message.content
      let content = '';
      if (Array.isArray(data.content)) {
        // Find the last text block (skip thinking blocks)
        for (const block of data.content) {
          if (block.text) content = block.text;
        }
      }
      if (!content) {
        content = data.choices?.[0]?.message?.content || '';
      }
      if (!content.trim()) {
        return { result: '', error: `Claude: Empty response. Raw: ${JSON.stringify(data).slice(0, 500)}` };
      }
      return { result: content.trim() };
    } catch (e) {
      return { result: '', error: `Claude: ${e.message}` };
    }
  }
}
