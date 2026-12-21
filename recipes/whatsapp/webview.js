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
// Privacy blur (Tauridium personal build). The chat list (left pane) is always
// blurred and revealed on hover. The conversation (right pane: header,
// messages, media, compose box) is blurred too; Ctrl+Option+B unblurs or
// re-blurs only the conversation, saved per service in localStorage.
//
// Blur selectors sit inside :where() so they have zero specificity; every
// reveal rule (which carries an id or more) therefore always wins over them.
// Edit, run tools/install-recipes.sh, then right-click the service and choose Reload.
// ---------------------------------------------------------------------------
function installPrivacyBlur() {
  if (window.__tauridiumPrivacy) return;
  window.__tauridiumPrivacy = true;

  const KEY = 'tauridium.privacy'; // 'off' = conversation unblurred
  const STYLE_ID = 'tauridium-privacy';
  const RADIUS = '6px';

  // Left pane: always blurred.
  const listBlurred = [
    '#pane-side img',
    "#pane-side [role='row'] [title]",
    "#pane-side [role='listitem'] [title]",
    "#pane-side [role='row'] span[dir]",
    "#pane-side [role='listitem'] span[dir]",
  ];
  const listRevealed = [
    "html.tp-list #pane-side [role='row']:hover",
    "html.tp-list #pane-side [role='row']:hover *",
    "html.tp-list #pane-side [role='listitem']:hover",
    "html.tp-list #pane-side [role='listitem']:hover *",
  ];

  // Right pane: blurred unless toggled off with Ctrl+Option+B.
  const chatBlurred = [
    '#main header img',
    '#main header span[dir]',
    // Message rows, bubbles and media (fallbacks for DOM changes)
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
  const chatRevealed = [
    'html.tp-chat #main header:hover',
    'html.tp-chat #main header:hover *',
    "html.tp-chat #main [role='row']:hover",
    "html.tp-chat #main [role='row']:hover *",
    'html.tp-chat #main [data-id]:hover',
    'html.tp-chat #main [data-id]:hover *',
    'html.tp-chat #main .message-in:hover',
    'html.tp-chat #main .message-in:hover *',
    'html.tp-chat #main .message-out:hover',
    'html.tp-chat #main .message-out:hover *',
    "html.tp-chat footer:hover [contenteditable='true']",
    "html.tp-chat footer [contenteditable='true']:focus",
  ];

  const blur = `{ filter: blur(${RADIUS}); transition: filter .15s ease; }`;
  const css = [
    `html.tp-list :where(${listBlurred.join(', ')}) ${blur}`,
    `html.tp-chat :where(${chatBlurred.join(', ')}) ${blur}`,
    `${[...listRevealed, ...chatRevealed].join(',\n')} { filter: none; }`,
  ].join('\n');

  const chatBlurOn = () => {
    try {
      return localStorage.getItem(KEY) !== 'off';
    } catch {
      return true;
    }
  };

  const inSync = () => {
    const root = document.documentElement;
    return (
      !!document.getElementById(STYLE_ID) &&
      root.classList.contains('tp-list') &&
      root.classList.contains('tp-chat') === chatBlurOn()
    );
  };

  const apply = () => {
    const root = document.documentElement;
    if (!root) return;
    root.classList.add('tp-list');
    root.classList.toggle('tp-chat', chatBlurOn());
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
          localStorage.setItem(KEY, chatBlurOn() ? 'off' : 'on');
        } catch {}
        apply();
      }
    },
    true,
  );

  apply();
  document.addEventListener('DOMContentLoaded', apply);
  new MutationObserver(() => {
    if (!inSync()) apply();
  }).observe(document, { childList: true, subtree: true });
}
