/**
 * Full-page translation engine with bilingual display.
 * Reports progress via chrome.storage.session so popup can display it.
 */
const PageTranslator = (() => {
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED',
    'SVG', 'MATH', 'CODE', 'PRE', 'KBD', 'VAR', 'SAMP',
    'TEXTAREA', 'INPUT', 'SELECT', 'BUTTON', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS'
  ]);

  const BLOCK_TAGS = new Set([
    'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'LI', 'TD', 'TH', 'BLOCKQUOTE', 'FIGCAPTION', 'CAPTION',
    'DT', 'DD', 'ARTICLE', 'SECTION', 'HEADER', 'FOOTER',
    'MAIN', 'ASIDE', 'NAV', 'DETAILS', 'SUMMARY'
  ]);

  const MAX_SEGMENT_LENGTH = 2000;
  const MAX_CONCURRENT = 5;
  const TRANSLATED_CLASS = 'aat-translated';
  const TRANSLATED_ATTR = 'data-aat-translated';

  let isTranslating = false;
  let abortController = null;
  let progressBar = null;

  // Progress tracking
  let totalBlocks = 0;
  let completedBlocks = 0;
  let errorBlocks = 0;

  /**
   * Report progress to chrome.storage.session for popup to read.
   */
  function reportProgress(status) {
    const data = {
      translateProgress: {
        status,
        done: completedBlocks,
        total: totalBlocks,
        errors: errorBlocks
      }
    };
    chrome.storage.local.set(data).catch(() => {});
  }

  /**
   * Start full-page translation.
   */
  async function start() {
    if (isTranslating) return;
    isTranslating = true;
    abortController = new AbortController();
    completedBlocks = 0;
    errorBlocks = 0;

    // Remove previous translations
    removeTranslations();

    // Collect translatable blocks
    const blocks = collectBlocks();
    totalBlocks = blocks.length;

    if (blocks.length === 0) {
      isTranslating = false;
      reportProgress('done');
      return;
    }

    // Show progress
    showProgress(0, blocks.length);
    reportProgress('translating');

    // Translate with concurrency control
    const queue = [...blocks];

    const workers = Array.from({ length: MAX_CONCURRENT }, async () => {
      while (queue.length > 0 && !abortController.signal.aborted) {
        const block = queue.shift();
        if (!block) break;

        const hasError = await translateBlock(block);
        completedBlocks++;
        if (hasError) errorBlocks++;
        showProgress(completedBlocks, totalBlocks);
        reportProgress('translating');
      }
    });

    await Promise.all(workers);

    // Clean up
    hideProgress();
    isTranslating = false;
    abortController = null;

    if (!abortController?.signal?.aborted) {
      reportProgress('done');
    }
  }

  /**
   * Stop ongoing translation.
   */
  function stop() {
    if (abortController) {
      abortController.abort();
    }
    isTranslating = false;
    hideProgress();
    reportProgress('stopped');
  }

  /**
   * Remove all inserted translations.
   */
  function removeTranslations() {
    document.querySelectorAll(`.${TRANSLATED_CLASS}`).forEach(el => el.remove());
    document.querySelectorAll(`[${TRANSLATED_ATTR}]`).forEach(el => {
      el.removeAttribute(TRANSLATED_ATTR);
    });
    hideProgress();
  }

  /**
   * Collect all translatable text blocks from the page.
   */
  function collectBlocks() {
    const blocks = [];
    const seen = new Set();

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT,
      {
        acceptNode(node) {
          if (SKIP_TAGS.has(node.tagName)) return NodeFilter.FILTER_REJECT;
          if (node.classList?.contains(TRANSLATED_CLASS)) return NodeFilter.FILTER_REJECT;
          if (node.closest?.('.aat-trigger, #aat-bubble-host')) return NodeFilter.FILTER_REJECT;
          if (node.offsetWidth === 0 && node.offsetHeight === 0) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let node;
    while ((node = walker.nextNode())) {
      if (!BLOCK_TAGS.has(node.tagName)) continue;

      const text = getDirectText(node).trim();
      if (text.length < 5) continue;
      if (seen.has(node)) continue;
      if (node.hasAttribute(TRANSLATED_ATTR)) continue;

      seen.add(node);
      blocks.push({ element: node, text });
    }

    return blocks;
  }

  /**
   * Get the direct text content of an element (excluding child block elements).
   */
  function getDirectText(element) {
    let text = '';
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        text += child.textContent;
      } else if (child.nodeType === Node.ELEMENT_NODE && !BLOCK_TAGS.has(child.tagName) && !SKIP_TAGS.has(child.tagName)) {
        text += child.textContent;
      }
    }
    return text;
  }

  /**
   * Translate a single block and insert the result.
   * @returns {boolean} true if there was an error
   */
  async function translateBlock(block) {
    if (abortController?.signal.aborted) return false;

    const { element, text } = block;
    element.setAttribute(TRANSLATED_ATTR, 'true');

    const segments = splitText(text, MAX_SEGMENT_LENGTH);

    const translatedEl = document.createElement('div');
    translatedEl.className = `${TRANSLATED_CLASS} aat-loading`;
    translatedEl.textContent = 'Translating...';
    element.after(translatedEl);

    try {
      const results = [];
      for (const segment of segments) {
        if (abortController?.signal.aborted) {
          translatedEl.remove();
          return false;
        }

        const response = await new Promise((resolve) => {
          chrome.runtime.sendMessage({ action: 'translate', text: segment }, resolve);
        });

        if (response?.error) {
          translatedEl.classList.remove('aat-loading');
          translatedEl.classList.add('aat-error');
          translatedEl.textContent = response.error;
          return true;
        }

        results.push(response?.result || '');
      }

      translatedEl.classList.remove('aat-loading');
      translatedEl.textContent = results.join('');
      return false;
    } catch (e) {
      translatedEl.classList.remove('aat-loading');
      translatedEl.classList.add('aat-error');
      translatedEl.textContent = 'Translation failed';
      return true;
    }
  }

  /**
   * Split text into segments, breaking at sentence boundaries.
   */
  function splitText(text, maxLen) {
    if (text.length <= maxLen) return [text];

    const segments = [];
    let remaining = text;

    while (remaining.length > 0) {
      if (remaining.length <= maxLen) {
        segments.push(remaining);
        break;
      }

      let breakAt = -1;
      const searchRange = remaining.substring(0, maxLen);

      for (const sep of ['. ', '。', '! ', '？', '? ', '！', '\n\n', '\n']) {
        const idx = searchRange.lastIndexOf(sep);
        if (idx > maxLen * 0.3) {
          breakAt = idx + sep.length;
          break;
        }
      }

      if (breakAt === -1) {
        const spaceIdx = searchRange.lastIndexOf(' ');
        if (spaceIdx > maxLen * 0.3) {
          breakAt = spaceIdx + 1;
        }
      }

      if (breakAt === -1) {
        breakAt = maxLen;
      }

      segments.push(remaining.substring(0, breakAt));
      remaining = remaining.substring(breakAt);
    }

    return segments;
  }

  function showProgress(done, total) {
    if (!progressBar) {
      progressBar = document.createElement('div');
      progressBar.className = 'aat-progress-bar';
      document.body.appendChild(progressBar);
    }
    const pct = total > 0 ? (done / total) * 100 : 0;
    progressBar.style.width = `${pct}%`;
  }

  function hideProgress() {
    if (progressBar) {
      progressBar.remove();
      progressBar = null;
    }
  }

  return { start, stop, removeTranslations, isTranslating: () => isTranslating };
})();
