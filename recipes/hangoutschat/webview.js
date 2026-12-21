function _interopRequireDefault(obj) {
  return obj && obj.__esModule ? obj : { default: obj };
}

const _path = _interopRequireDefault(require('path'));

module.exports = Ferdium => {
  // if the user is on googlechat landing page, go to the login page.
  if (
    location.hostname === 'workspace.google.com' &&
    location.href.includes('products/chat/')
  ) {
    location.href =
      'https://accounts.google.com/AccountChooser?continue=https://chat.google.com/?referrer=2';
  }

  // div definition of the text element listing the number of unread "Direct messages"
  const directMessageSelector = 'div[data-section-type="1"] div.TeR7uc';

  // div definition of the text element listing the number of unread "Spaces" messages
  const indirectMessageSelector = 'div[data-section-type="2"] div.TeR7uc';

  const getMessages = () => {
    // get unread direct messages
    let directCount;
    let indirectCount;

    // get unread direct messages count
    const directCountSelector = document.querySelector(directMessageSelector);
    if (directCountSelector) {
      directCount = Number(directCountSelector.textContent);
    }

    // get unread indirect (spaces) messages
    const indirectCountSelector = document.querySelector(
      indirectMessageSelector,
    );
    if (indirectCountSelector) {
      indirectCount = Number(indirectCountSelector.textContent);
    }

    // set Ferdium badge
    Ferdium.setBadge(directCount, indirectCount);
  };

  Ferdium.loop(getMessages);

  Ferdium.injectCSS(_path.default.join(__dirname, 'service.css'));

  document.addEventListener('click', e => {
    // @ts-expect-error
    const { tagName, target, href } = e.target;

    if (tagName === 'A' && target === '_blank') {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.open(href);
    }
  });

  syncThemeColor();
};

// ---------------------------------------------------------------------------
// Title bar colour fix (Tauridium personal build). macOS tints the window title
// bar from the page's declared theme-color. Google Chat declares a light one
// even in its dark theme, so replace it with the page's real background.
// Edit, run tools/install-recipes.sh, then Hibernate and reopen the service.
// ---------------------------------------------------------------------------
function syncThemeColor() {
  if (window.__tauridiumThemeColor) return;
  window.__tauridiumThemeColor = true;

  const META_ID = 'tauridium-theme-color';

  const isOpaque = color =>
    !!color && color !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(color);

  const pageBackground = () => {
    for (const el of [document.body, document.documentElement]) {
      if (!el) continue;
      const bg = getComputedStyle(el).backgroundColor;
      if (isOpaque(bg)) return bg;
    }
    return matchMedia('(prefers-color-scheme: dark)').matches ? '#1f1f1f' : '#ffffff';
  };

  const apply = () => {
    if (!document.head) return;
    for (const meta of document.head.querySelectorAll('meta[name="theme-color"]')) {
      if (meta.id !== META_ID) meta.remove();
    }
    let ours = document.getElementById(META_ID);
    if (!ours) {
      ours = document.createElement('meta');
      ours.id = META_ID;
      ours.name = 'theme-color';
      document.head.append(ours);
    }
    const color = pageBackground();
    if (ours.content !== color) ours.content = color;
  };

  // Coalesce bursts of DOM changes into at most one check per second.
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      apply();
    }, 1000);
  };

  apply();
  document.addEventListener('DOMContentLoaded', apply);
  window.addEventListener('load', apply);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
  new MutationObserver(schedule).observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style'],
  });
}
