/**
 * Background Service Worker — central hub for API calls.
 * Content scripts send translation requests here via chrome.runtime.sendMessage.
 */

// Load dependencies
importScripts(
  '../lib/storage.js',
  '../lib/providers/base.js',
  '../lib/providers/openai.js',
  '../lib/providers/claude.js',
  '../lib/providers/gemini.js',
  '../lib/providers/deepseek.js',
  '../lib/providers/qwen.js',
  '../lib/providers/custom.js',
  '../lib/translator.js'
);

/**
 * Handle messages from content scripts and popup.
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'translate') {
    handleTranslate(message).then(sendResponse);
    return true; // Keep message channel open for async response
  }

  if (message.action === 'getSettings') {
    TranslateStorage.getAll().then(sendResponse);
    return true;
  }

  if (message.action === 'translatePage') {
    // Forward the command to the content script in the active tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'startPageTranslation' });
      }
    });
    sendResponse({ ok: true });
    return false;
  }

  if (message.action === 'stopPageTranslation') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'stopPageTranslation' });
      }
    });
    sendResponse({ ok: true });
    return false;
  }
});

/**
 * Handle a translation request.
 */
async function handleTranslate(message) {
  const settings = await TranslateStorage.getAll();
  const text = message.text || '';

  if (!text.trim()) {
    return { result: '', error: 'No text to translate' };
  }

  return Translator.translate(text, settings);
}

/**
 * Context menu: translate selected text.
 */
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'translate-selection',
    title: 'Translate "%s"',
    contexts: ['selection']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'translate-selection' && info.selectionText) {
    const settings = await TranslateStorage.getAll();
    const result = await Translator.translate(info.selectionText, settings);

    // Send the result to the content script to display in a bubble
    chrome.tabs.sendMessage(tab.id, {
      action: 'showTranslation',
      text: info.selectionText,
      translation: result.result,
      error: result.error
    });
  }
});

/**
 * Keyboard shortcut: translate page.
 */
chrome.commands.onCommand.addListener((command) => {
  if (command === 'translate-page') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'startPageTranslation' });
      }
    });
  }
});
