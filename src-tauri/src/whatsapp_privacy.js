// WhatsApp Web privacy blur: blurs names, avatars, previews, messages and media
// until hovered. Ctrl+Option+B toggles; the choice persists per service.
(function () {
  if (window.__tauridiumPrivacy) return;
  window.__tauridiumPrivacy = true;

  var KEY = "tauridium.privacy";
  var STYLE_ID = "tauridium-privacy";
  var B = "filter: blur(6px) !important; transition: filter .15s ease !important;";
  var R = "filter: none !important;";
  var css = [
    // Chat list: avatars, names, previews (reveal the whole row on hover)
    "html.tp-on #pane-side img," +
      "html.tp-on #pane-side [role='gridcell'] span[title]," +
      "html.tp-on #pane-side [role='row'] [title]," +
      "html.tp-on #pane-side [role='listitem'] [title]," +
      "html.tp-on #pane-side [role='row'] span[dir='ltr']," +
      "html.tp-on #pane-side [role='listitem'] span[dir='ltr']," +
      "html.tp-on #pane-side [role='row'] span[dir='auto']," +
      "html.tp-on #pane-side [role='listitem'] span[dir='auto'] {" + B + "}",
    "html.tp-on #pane-side [role='row']:hover *," +
      "html.tp-on #pane-side [role='listitem']:hover * {" + R + "}",
    // Open chat header
    "html.tp-on #main header img, html.tp-on #main header span[dir] {" + B + "}",
    "html.tp-on #main header:hover img, html.tp-on #main header:hover span[dir] {" + R + "}",
    // Message rows, bubbles and media. WhatsApp renames classes often, so match
    // the conversation's list rows, message ids and copyable text as fallbacks.
    "html.tp-on #main [role='application'] [role='row']," +
      "html.tp-on #main [data-id]," +
      "html.tp-on #main .message-in, html.tp-on #main .message-out," +
      "html.tp-on #main .copyable-text, html.tp-on #main [data-pre-plain-text]," +
      "html.tp-on #main img, html.tp-on #main video {" + B + "}",
    "html.tp-on #main [role='row']:hover, html.tp-on #main [role='row']:hover *," +
      "html.tp-on #main [data-id]:hover, html.tp-on #main [data-id]:hover *," +
      "html.tp-on #main .message-in:hover, html.tp-on #main .message-in:hover *," +
      "html.tp-on #main .message-out:hover, html.tp-on #main .message-out:hover *," +
      "html.tp-on #main header:hover img {" + R + "}",
    // Compose box: blurred unless focused or hovered
    "html.tp-on footer [contenteditable='true'] {" + B + "}",
    "html.tp-on footer [contenteditable='true']:focus," +
      "html.tp-on footer:hover [contenteditable='true'] {" + R + "}",
  ].join("\n");

  function enabled() {
    try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; }
  }

  function apply() {
    var root = document.documentElement;
    if (!root) return;
    root.classList.toggle("tp-on", enabled());
    var head = document.head;
    if (head && !document.getElementById(STYLE_ID)) {
      var style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = css;
      head.appendChild(style);
    }
  }

  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey && e.altKey && !e.metaKey && e.code === "KeyB") {
      e.preventDefault();
      e.stopPropagation();
      try { localStorage.setItem(KEY, enabled() ? "off" : "on"); } catch (err) {}
      apply();
    }
  }, true);

  apply();
  document.addEventListener("DOMContentLoaded", apply);
  new MutationObserver(function () {
    if (!document.getElementById(STYLE_ID) ||
        document.documentElement.classList.contains("tp-on") !== enabled()) apply();
  }).observe(document, { childList: true, subtree: true });
})();
