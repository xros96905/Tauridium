function _interopRequireDefault(obj) {
  return obj && obj.__esModule ? obj : { default: obj };
}

const _path = _interopRequireDefault(require('path'));

module.exports = Ferdium => {
  let dbCache;

  const getMessages = () => {
    if (dbCache) {
      let unreadCount = 0;
      let unreadMutedCount = 0;

      const txn = dbCache.transaction('chat', 'readonly');
      const store = txn.objectStore('chat');
      const query = store.getAll();
      query.onsuccess = event => {
        for (const chat of event.target.result) {
          if (chat.unreadCount > 0 && !chat.archive) {
            if (chat.muteExpiration != 0 || chat.isAutoMuted) {
              unreadMutedCount += chat.unreadCount;
            } else {
              unreadCount += chat.unreadCount;
            }
          }
        }

        Ferdium.setBadge(unreadCount, unreadMutedCount);
      };

      query.addEventListener('error', event => {
        console.error('Loading data from database failed:', event);
      });
    } else {
      const dbsPromise = indexedDB.databases();
      dbsPromise.then(databases => {
        for (let index in databases) {
          //Wait for model-storage db to be available before calling indexedDB.open(). This is to make sure whatsapp created the model-storage DB
          if (databases[index].name === 'model-storage') {
            const request = window.indexedDB.open('model-storage');
            request.onsuccess = () => {
              dbCache = request.result;
              // This will be called when db.delete is triggered, we need to close and set dbCache to null to trigger lookup again
              dbCache.onversionchange = () => {
                dbCache.close();
                dbCache = null;
              };
            };
            request.addEventListener('error', () => {
              console.error('Opening model-storage database failed:', event);
            });
          }
        }
      });
    }
  };

  // inject webview hacking script
  Ferdium.injectJSUnsafe(_path.default.join(__dirname, 'webview-unsafe.js'));

  const getActiveDialogTitle = () => {
    const element = document.querySelector('header .emoji-texttt');

    Ferdium.setDialogTitle(element ? element.textContent : '');
  };

  const loopFunc = () => {
    getMessages();
    getActiveDialogTitle();
  };

  window.addEventListener('beforeunload', async () => {
    Ferdium.releaseServiceWorkers();
  });

  Ferdium.handleDarkMode(isEnabled => {
    if (isEnabled) {
      document.body.classList.add('dark');
    } else {
      document.body.classList.remove('dark');
    }
  });

  Ferdium.loop(loopFunc);

  Ferdium.injectCSS(_path.default.join(__dirname, 'service.css'));

  installPrivacyBlur();
};

// ---------------------------------------------------------------------------
// Privacy blur (Tauridium personal build). Blurs names, avatars, previews,
// messages and media until hovered. Ctrl+Option+B toggles; the choice is saved
// per service in localStorage.
//
// Blur selectors sit inside :where() so they have zero specificity; every
// reveal rule (which carries an id) therefore always wins over them.
// Edit, run tools/install-recipes.sh, then Hibernate and reopen the service.
// ---------------------------------------------------------------------------
function installPrivacyBlur() {
  if (window.__tauridiumPrivacy) return;
  window.__tauridiumPrivacy = true;

  const KEY = 'tauridium.privacy';
  const STYLE_ID = 'tauridium-privacy';
  const RADIUS = '6px';

  const blurred = [
    // Chat list: avatars, names, previews
    '#pane-side img',
    "#pane-side [role='row'] [title]",
    "#pane-side [role='listitem'] [title]",
    "#pane-side [role='row'] span[dir]",
    "#pane-side [role='listitem'] span[dir]",
    // Open chat: header
    '#main header img',
    '#main header span[dir]',
    // Open chat: message rows, bubbles and media (fallbacks for DOM changes)
    "#main [role='application'] [role='row']",
    '#main [data-id]',
    '#main .message-in',
    '#main .message-out',
    '#main .copyable-text',
    '#main [data-pre-plain-text]',
    '#main img',
    '#main video',
    // Compose box
    "footer [contenteditable='true']",
  ];

  const revealed = [
    "html.tp-on #pane-side [role='row']:hover",
    "html.tp-on #pane-side [role='row']:hover *",
    "html.tp-on #pane-side [role='listitem']:hover",
    "html.tp-on #pane-side [role='listitem']:hover *",
    'html.tp-on #main header:hover',
    'html.tp-on #main header:hover *',
    "html.tp-on #main [role='row']:hover",
    "html.tp-on #main [role='row']:hover *",
    'html.tp-on #main [data-id]:hover',
    'html.tp-on #main [data-id]:hover *',
    'html.tp-on #main .message-in:hover',
    'html.tp-on #main .message-in:hover *',
    'html.tp-on #main .message-out:hover',
    'html.tp-on #main .message-out:hover *',
    "html.tp-on footer:hover [contenteditable='true']",
    "html.tp-on footer [contenteditable='true']:focus",
  ];

  const css =
    `html.tp-on :where(${blurred.join(', ')}) {` +
    ` filter: blur(${RADIUS}); transition: filter .15s ease; }\n` +
    `${revealed.join(',\n')} { filter: none; }`;

  const enabled = () => {
    try {
      return localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  };

  const apply = () => {
    const root = document.documentElement;
    if (!root) return;
    root.classList.toggle('tp-on', enabled());
    if (document.head && !document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = css;
      document.head.append(style);
    }
  };

  document.addEventListener(
    'keydown',
    e => {
      if (e.ctrlKey && e.altKey && !e.metaKey && e.code === 'KeyB') {
        e.preventDefault();
        e.stopPropagation();
        try {
          localStorage.setItem(KEY, enabled() ? 'off' : 'on');
        } catch {}
        apply();
      }
    },
    true,
  );

  apply();
  document.addEventListener('DOMContentLoaded', apply);
  new MutationObserver(() => {
    if (
      !document.getElementById(STYLE_ID) ||
      document.documentElement.classList.contains('tp-on') !== enabled()
    ) {
      apply();
    }
  }).observe(document, { childList: true, subtree: true });
}
