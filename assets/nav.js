/* Shared top nav. Add new tools to TOOLS only — every page picks them up.
   Each page provides <div id="nav"></div> as the mount point. */
(function () {
  var TOOLS = [
    { href: '/price-id', label: 'Price ID' },
    { href: '/sokoban', label: 'Sokoban' },
    { href: '/wish', label: 'Wish' },
    { href: '/monsters', label: 'Monsters' },
    { href: '/dungeon', label: 'Dungeon' },
    { href: '/messages', label: 'Messages' },
    { href: '/passtune', label: 'Tune' },
    { href: '/checklist', label: 'Checklist' },
  ];

  function mount() {
    var el = document.getElementById('nav');
    if (!el) return;

    // '/price-id.html', '/price-id/', '/price-id' all normalize to '/price-id'
    var here = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    var atHome = here === '/' || here === '/index';

    var links = TOOLS.map(function (t) {
      var cur = here === t.href ? ' aria-current="page"' : '';
      return '<a href="' + t.href + '"' + cur + '>' + t.label + '</a>';
    }).join('');

    el.outerHTML =
      '<nav class="nav"><div class="nav-inner">' +
        '<a class="nav-brand" href="/"' + (atHome ? ' aria-current="page"' : '') + '>' +
          "<span class=\"tick\">&gt;</span> statico's nethack tools" +
        '</a>' +
        '<div class="nav-links">' + links + '</div>' +
        '<div class="nav-spacer"></div>' +
        '<a class="btn nav-play" href="https://github.com/statico/nethack-tiles-client#readme" rel="noopener" title="Play on NAO &amp; Hardfought with the NetHack Tiles Client">' +
          icon('play', 'icon-fill') + 'Play</a>' +
        '<div class="nav-links">' +
          '<a href="https://github.com/statico/nethack-tools" rel="noopener">GitHub</a>' +
          '<button type="button" class="theme-btn" id="theme-btn"></button>' +
        '</div>' +
      '</div></nav>' +
      // Scrolls away under the sticky nav; the Play button stays as the reminder.
      '<a class="client-banner" href="https://github.com/statico/nethack-tiles-client#readme" rel="noopener">' +
        '<div class="client-banner-inner">' +
          '<img class="client-banner-icon" src="/assets/tiles-client.png" alt="" width="32" height="32">' +
          '<div class="client-banner-text">' +
            '<span class="client-banner-title">NetHack Tiles Client</span>' +
            '<span class="client-banner-sub">Play on nethack.alt.org and hardfought.org with graphical tiles. ' +
              '<span class="client-banner-os">macOS &middot; Windows &middot; Linux</span></span>' +
          '</div>' +
          '<span class="btn client-banner-go">Download ' + icon('arrow-right') + '</span>' +
        '</div>' +
      '</a>';

    mountTheme();
  }

  /* Theme switcher. Cycles system -> light -> dark and shows where it is now;
     the label says what you are looking at, not what the click will do. */
  var GLYPH = { system: 'monitor', light: 'sun', dark: 'moon' };

  function mountTheme() {
    var btn = document.getElementById('theme-btn');
    if (!btn || !window.NHTheme) return;

    function label() {
      var m = NHTheme.get();
      btn.innerHTML = icon(GLYPH[m], 'theme-glyph') + '<span class="theme-word">Theme</span>';
      btn.setAttribute('aria-label',
        'Theme: ' + m + (m === 'system' ? ' (following your device)' : '') +
        '. Switch to ' + NHTheme.next() + '.');
      btn.title = btn.getAttribute('aria-label');
    }

    btn.addEventListener('click', function () { NHTheme.cycle(); });
    NHTheme.onChange(label);
    label();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
