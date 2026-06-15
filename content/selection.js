/**
 * Selection detection module — shows a translate trigger icon on text selection.
 */
const SelectionHandler = (() => {
  let triggerEl = null;
  let selectedText = '';
  let selectionRect = null;

  function init() {
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
  }

  function onMouseDown(e) {
    // If clicking on our trigger icon, don't dismiss
    if (e.target.closest?.('.aat-trigger')) return;

    // Hide trigger
    removeTrigger();

    // If clicking outside bubble, hide it too
    const bubbleHost = document.getElementById('aat-bubble-host');
    if (bubbleHost && !bubbleHost.contains(e.target)) {
      TranslateBubble.hide();
    }
  }

  function onMouseUp(e) {
    // Don't trigger on our own elements
    if (e.target.closest?.('.aat-trigger') || e.target.closest?.('#aat-bubble-host')) return;

    // Small delay to let the selection finalize
    setTimeout(() => {
      const selection = window.getSelection();
      const text = selection?.toString().trim();

      if (text && text.length > 1) {
        selectedText = text;
        const range = selection.getRangeAt(0);
        selectionRect = range.getBoundingClientRect();
        showTrigger(selectionRect);
      } else {
        removeTrigger();
      }
    }, 10);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      removeTrigger();
      TranslateBubble.hide();
    }
  }

  function showTrigger(rect) {
    removeTrigger();

    triggerEl = document.createElement('div');
    triggerEl.className = 'aat-trigger';
    triggerEl.innerHTML = `
      <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M12.87 15.07l-2.54-2.51.03-.03A17.52 17.52 0 0014.07 6H17V4h-7V2H8v2H1v2h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/>
      </svg>
    `;

    // Position: to the right of the selection
    const x = rect.right + window.scrollX + 5;
    const y = rect.top + window.scrollY - 5;

    triggerEl.style.left = `${x}px`;
    triggerEl.style.top = `${y}px`;

    triggerEl.addEventListener('click', onTriggerClick);

    document.body.appendChild(triggerEl);
  }

  function onTriggerClick(e) {
    e.preventDefault();
    e.stopPropagation();

    if (!selectedText || !selectionRect) return;

    const x = selectionRect.left + window.scrollX;
    const y = selectionRect.bottom + window.scrollY;

    // Show loading bubble
    TranslateBubble.showLoading(x, y, selectedText);
    removeTrigger();

    // Send translation request to background
    chrome.runtime.sendMessage(
      { action: 'translate', text: selectedText },
      (response) => {
        if (chrome.runtime.lastError) {
          TranslateBubble.updateResult('', 'Extension error: ' + chrome.runtime.lastError.message);
          return;
        }

        // Get provider name for display
        chrome.runtime.sendMessage({ action: 'getSettings' }, (settings) => {
          const providerName = settings?.provider || '';
          TranslateBubble.updateResult(
            response?.result || '',
            response?.error || '',
            providerName
          );
        });
      }
    );
  }

  function removeTrigger() {
    if (triggerEl) {
      triggerEl.remove();
      triggerEl = null;
    }
  }

  return { init };
})();
