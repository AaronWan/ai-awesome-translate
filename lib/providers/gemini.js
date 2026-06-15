/**
 * Google Gemini provider.
 */
class GeminiProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.model = config.model || 'gemini-2.0-flash';
  }

  async translate(text, sourceLang, targetLang, customPrompt) {
    const messages = this.buildPrompt(text, sourceLang, targetLang, customPrompt);
    const validation = this.validate();
    if (!validation.valid) return { result: '', error: validation.error };

    const systemMsg = messages.find(m => m.role === 'system')?.content || '';
    const userMsg = messages.find(m => m.role === 'user')?.content || '';

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemMsg }] },
          contents: [{ parts: [{ text: userMsg }] }],
          generationConfig: { temperature: 0.3 }
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error?.message || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!content.trim()) {
        return { result: '', error: `Gemini: Empty response. Raw: ${JSON.stringify(data).slice(0, 500)}` };
      }
      return { result: content.trim() };
    } catch (e) {
      return { result: '', error: `Gemini: ${e.message}` };
    }
  }
}
