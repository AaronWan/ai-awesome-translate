/**
 * Content script main entry point.
 * Initializes selection handler and listens for messages from background.
 */
(function () {
  'use strict';

  // Prevent double initialization
  if (window.__aatInitialized) return;
  window.__aatInitialized = true;

  // Initialize selection (word/phrase) translation
  SelectionHandler.init();

  // Listen for messages from background service worker
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.action) {
      case 'startPageTranslation':
        PageTranslator.start();
        sendResponse({ ok: true });
        break;

      case 'stopPageTranslation':
        PageTranslator.stop();
        PageTranslator.removeTranslations();
        sendResponse({ ok: true });
        break;

      case 'showTranslation':
        // Show translation result from context menu
        handleContextMenuTranslation(message);
        sendResponse({ ok: true });
        break;

      case 'ping':
        sendResponse({ ok: true, translating: PageTranslator.isTranslating() });
        break;
    }
  });

  /**
   * Handle translation result from right-click context menu.
   */
  function handleContextMenuTranslation(message) {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      // Show at center of viewport if no selection
      const x = window.innerWidth / 2 - 100 + window.scrollX;
      const y = window.innerHeight / 3 + window.scrollY;
      TranslateBubble.show(x, y, message.text, message.translation, message.error, '');
      return;
    }

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const x = rect.left + window.scrollX;
    const y = rect.bottom + window.scrollY;

    chrome.storage.sync.get('provider', (data) => {
      TranslateBubble.show(x, y, message.text, message.translation, message.error, data.provider || '');
    });
  }
})();
