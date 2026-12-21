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

  // Link handling (Tauridium personal build). Send every ordinary web link
  // through a plain window.open, which Tauridium opens in the default browser
  // when the service's "Open links externally" setting is on. Google's
  // redirect wrapper (google.com/url?q=...) is unwrapped first. Links that
  // stay inside Google Chat (other chats, spaces) are left alone.
  document.addEventListener(
    'click',
    e => {
      if (e.defaultPrevented || e.button !== 0) return;
      const anchor = e.target instanceof Element && e.target.closest('a[href]');
      if (!anchor) return;
      const url = externalUrl(anchor.href);
      if (!url) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.open(url);
    },
    true,
  );

  syncThemeColor();
};

// Returns the destination for an external http(s) link, or null for links
// that should stay inside Google Chat.
function externalUrl(href) {
  let url;
  try {
    url = new URL(href, location.href);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const isGoogleRedirect =
    /(^|\.)google\.[a-z.]+$/.test(url.hostname) && url.pathname === '/url';
  if (isGoogleRedirect) {
    const target = url.searchParams.get('q') || url.searchParams.get('url');
    if (target && /^https?:\/\//i.test(target)) return target;
  }
  const internal = ['chat.google.com', 'mail.google.com'];
  if (internal.includes(url.hostname) && url.hostname === location.hostname) {
    return null;
  }
  return url.href;
}

// ---------------------------------------------------------------------------
// Title bar colour fix (Tauridium personal build). On recent macOS the window
// title bar adapts to the colour at the top of the page beneath it. Google
// Chat leaves its root (html/body) background light and paints the dark UI on
// top, so the title bar turns light. Paint the root with the colour actually
// shown at the top of the page, and declare it as theme-color too.
// Edit, run tools/install-recipes.sh, then right-click the service and choose Reload.
// ---------------------------------------------------------------------------
function syncThemeColor() {
  if (window.__tauridiumThemeColor) return;
  window.__tauridiumThemeColor = true;

  const STYLE_ID = 'tauridium-root-bg';
  const META_ID = 'tauridium-theme-color';

  const isOpaque = color =>
    !!color && color !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(color);

  // Colour visible at the top edge: walk up from the element under the
  // top-middle point until one has an opaque background.
  const topColor = () => {
    let el = document.elementFromPoint(innerWidth / 2, 4);
    while (el && el !== document.documentElement && el !== document.body) {
      const bg = getComputedStyle(el).backgroundColor;
      if (isOpaque(bg)) return bg;
      el = el.parentElement;
    }
    return null;
  };

  let current = null;
  const apply = () => {
    if (!document.head || !document.body) return;
    const color = topColor();
    if (!color || color === current) return;
    current = color;

    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.append(style);
    }
    style.textContent = `html, body { background-color: ${color} !important; }`;

    for (const meta of document.head.querySelectorAll('meta[name="theme-color"]')) {
      if (meta.id !== META_ID) meta.remove();
    }
    let meta = document.getElementById(META_ID);
    if (!meta) {
      meta = document.createElement('meta');
      meta.id = META_ID;
      meta.name = 'theme-color';
      document.head.append(meta);
    }
    meta.content = color;
  };

  // Coalesce bursts of DOM changes into at most one check per second.
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      if (!document.getElementById(STYLE_ID)) current = null;
      apply();
    }, 1000);
  };

  document.addEventListener('DOMContentLoaded', schedule);
  window.addEventListener('load', schedule);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    current = null;
    schedule();
  });
  new MutationObserver(schedule).observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style'],
  });
}
