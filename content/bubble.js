/**
 * Translation bubble UI using Shadow DOM for style isolation.
 */
const TranslateBubble = (() => {
  let hostEl = null;
  let shadowRoot = null;

  const BUBBLE_STYLES = `
    :host {
      all: initial;
      position: absolute;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .bubble {
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15), 0 2px 8px rgba(0, 0, 0, 0.1);
      padding: 16px;
      max-width: 420px;
      min-width: 200px;
      font-size: 14px;
      line-height: 1.6;
      color: #1f2937;
      border: 1px solid rgba(99, 102, 241, 0.15);
      animation: aat-fadeIn 0.15s ease;
    }
    @keyframes aat-fadeIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .source {
      color: #6b7280;
      font-size: 12px;
      margin-bottom: 8px;
      padding-bottom: 8px;
      border-bottom: 1px solid #f3f4f6;
      word-break: break-word;
    }
    .result {
      color: #111827;
      font-size: 14px;
      word-break: break-word;
      white-space: pre-wrap;
    }
    .result.loading {
      color: #9ca3af;
    }
    .result.error {
      color: #dc2626;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid #f3f4f6;
    }
    .btn {
      background: none;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 12px;
      color: #6b7280;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .btn:hover {
      border-color: #6366f1;
      color: #6366f1;
      background: rgba(99, 102, 241, 0.05);
    }
    .btn.copied {
      border-color: #10b981;
      color: #10b981;
    }
    .close {
      position: absolute;
      top: 8px;
      right: 10px;
      background: none;
      border: none;
      font-size: 16px;
      color: #9ca3af;
      cursor: pointer;
      padding: 2px 4px;
      line-height: 1;
    }
    .close:hover {
      color: #4b5563;
    }
    .provider-tag {
      display: inline-block;
      font-size: 10px;
      color: #a5b4fc;
      background: rgba(99, 102, 241, 0.08);
      border-radius: 4px;
      padding: 1px 6px;
      margin-left: 4px;
    }
  `;

  function create() {
    if (hostEl) return;

    hostEl = document.createElement('div');
    hostEl.id = 'aat-bubble-host';
    shadowRoot = hostEl.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = BUBBLE_STYLES;
    shadowRoot.appendChild(style);

    document.body.appendChild(hostEl);
  }

  function show(x, y, sourceText, translatedText, error, providerName) {
    create();

    // Clear previous content (keep style)
    const existing = shadowRoot.querySelector('.bubble');
    if (existing) existing.remove();

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = `
      <button class="close">&times;</button>
      <div class="source">${escapeHtml(sourceText.length > 200 ? sourceText.slice(0, 200) + '...' : sourceText)}</div>
      <div class="result ${error ? 'error' : ''}">${error ? escapeHtml(error) : escapeHtml(translatedText)}</div>
      ${!error && translatedText ? `
        <div class="actions">
          <button class="btn copy-btn">Copy</button>
          <span class="provider-tag">${escapeHtml(providerName || '')}</span>
        </div>
      ` : ''}
    `;

    shadowRoot.appendChild(bubble);

    // Position the bubble
    const rect = bubble.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = x;
    let top = y + 10;

    // Keep within viewport
    if (left + rect.width > viewportWidth - 20) {
      left = viewportWidth - rect.width - 20;
    }
    if (left < 10) left = 10;
    if (top + rect.height > viewportHeight + window.scrollY - 20) {
      top = y - rect.height - 10;
    }

    hostEl.style.left = `${left}px`;
    hostEl.style.top = `${top}px`;

    // Event listeners
    bubble.querySelector('.close').addEventListener('click', hide);

    const copyBtn = bubble.querySelector('.copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(translatedText).then(() => {
          copyBtn.textContent = 'Copied!';
          copyBtn.classList.add('copied');
          setTimeout(() => {
            copyBtn.textContent = 'Copy';
            copyBtn.classList.remove('copied');
          }, 1500);
        });
      });
    }
  }

  function showLoading(x, y, sourceText) {
    create();

    const existing = shadowRoot.querySelector('.bubble');
    if (existing) existing.remove();

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = `
      <button class="close">&times;</button>
      <div class="source">${escapeHtml(sourceText.length > 200 ? sourceText.slice(0, 200) + '...' : sourceText)}</div>
      <div class="result loading">Translating...</div>
    `;

    shadowRoot.appendChild(bubble);

    hostEl.style.left = `${x}px`;
    hostEl.style.top = `${y + 10}px`;

    bubble.querySelector('.close').addEventListener('click', hide);
  }

  function updateResult(translatedText, error, providerName) {
    if (!shadowRoot) return;
    const resultEl = shadowRoot.querySelector('.result');
    if (!resultEl) return;

    resultEl.classList.remove('loading');

    if (error) {
      resultEl.classList.add('error');
      resultEl.textContent = error;
    } else {
      resultEl.textContent = translatedText;

      // Add action buttons
      const bubble = shadowRoot.querySelector('.bubble');
      const existingActions = bubble.querySelector('.actions');
      if (!existingActions && translatedText) {
        const actions = document.createElement('div');
        actions.className = 'actions';
        actions.innerHTML = `
          <button class="btn copy-btn">Copy</button>
          <span class="provider-tag">${escapeHtml(providerName || '')}</span>
        `;
        bubble.appendChild(actions);

        actions.querySelector('.copy-btn').addEventListener('click', () => {
          const btn = actions.querySelector('.copy-btn');
          navigator.clipboard.writeText(translatedText).then(() => {
            btn.textContent = 'Copied!';
            btn.classList.add('copied');
            setTimeout(() => {
              btn.textContent = 'Copy';
              btn.classList.remove('copied');
            }, 1500);
          });
        });
      }
    }
  }

  function hide() {
    if (hostEl) {
      hostEl.remove();
      hostEl = null;
      shadowRoot = null;
    }
  }

  function isVisible() {
    return !!hostEl && document.body.contains(hostEl);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  return { show, showLoading, updateResult, hide, isVisible };
})();
