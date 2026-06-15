/**
 * Simple i18n helper wrapping chrome.i18n.getMessage.
 */
const I18n = {
  get(key, substitutions) {
    return chrome.i18n.getMessage(key, substitutions) || key;
  }
};
