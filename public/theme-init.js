// Reads the saved theme and applies it before the first paint so there's no
// flash of the wrong theme. Kept inlined previously; external so a strict
// Content-Security-Policy (script-src 'self') can allow it without a hash.
(function () {
  try {
    var theme = localStorage.getItem('chatbot_theme') || 'dark';
    document.documentElement.className = theme;
  } catch (e) {
    document.documentElement.className = 'dark';
  }
})();