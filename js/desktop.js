/* HTML Studio standalone — the desktop home shown after a key is accepted.
   Mirrors src/components/studio/DesktopHome.jsx: app tiles, personal apps saved
   in the key's storage, a start menu and a taskbar with the clock. GitHub-style
   Primer look. Styled from this file so a build copied without it never loses
   the look of the rest of the studio. */
(function (HS) {
  var STYLE_ID = 'hs-desktop-css';
  var host = null;
  var clockTimer = null;
  var menuOpen = false;
  var menu = null;

  var CSS = [
    '#hs-desktop{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;',
    'color:var(--hs-text,#e6edf3);background:var(--hs-bg,#0d1117);',
    'font-family:var(--hs-font,"Segoe UI",-apple-system,Helvetica,Arial,sans-serif);font-size:14px;}',
    '#hs-desktop *{box-sizing:border-box;}',
    '#hs-desktop .d-top{display:flex;align-items:center;gap:9px;padding:9px 14px;',
    'border-bottom:1px solid var(--hs-border,#30363d);background:var(--hs-panel,#161b22);}',
    '#hs-desktop .d-brand{display:flex;align-items:center;gap:8px;font-weight:600;font-size:13px;}',
    '#hs-desktop .d-mark{width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;',
    'font-family:var(--hs-mono,monospace);font-size:10px;font-weight:700;border:1px solid var(--hs-border,#30363d);',
    'color:var(--hs-accent,#2f81f7);}',
    '#hs-desktop .d-grow{flex:1;}',
    '#hs-desktop .d-chip{font-size:11px;padding:2px 9px;border-radius:999px;border:1px solid var(--hs-border,#30363d);',
    'color:var(--hs-dim,#8b949e);}',
    '#hs-desktop .d-btn{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:6px;font-size:12px;',
    'color:var(--hs-text,#e6edf3);background:var(--hs-panel2,#21262d);border:1px solid var(--hs-border,#30363d);cursor:pointer;',
    'font-family:inherit;}',
    '#hs-desktop .d-btn:hover{background:var(--hs-panel3,#30363d);}',
    '#hs-desktop .d-btn.primary{color:var(--hs-accentText,#fff);background:var(--hs-accent,#2f81f7);border-color:transparent;}',
    '#hs-desktop .d-body{flex:1;overflow:auto;padding:22px clamp(14px,4vw,44px) 22px;}',
    '#hs-desktop .d-head{max-width:920px;margin:0 auto 18px;}',
    '#hs-desktop .d-head h1{margin:0 0 4px;font-size:16px;font-weight:600;}',
    '#hs-desktop .d-head p{margin:0;font-size:12px;color:var(--hs-dim,#8b949e);}',
    '#hs-desktop .d-grid{max-width:920px;margin:0 auto;display:grid;gap:8px;',
    'grid-template-columns:repeat(auto-fill,minmax(168px,1fr));}',
    '#hs-desktop .d-tile{display:flex;flex-direction:column;gap:4px;text-align:left;padding:10px 12px;border-radius:6px;',
    'background:var(--hs-panel,#161b22);border:1px solid var(--hs-border,#30363d);cursor:pointer;color:inherit;',
    'font-family:inherit;font-size:12px;transition:border-color .15s,background .15s;}',
    '#hs-desktop .d-tile:hover{border-color:var(--hs-accent,#2f81f7);background:var(--hs-panel2,#21262d);}',
    '#hs-desktop .d-tile .ico{font-size:15px;line-height:1;color:var(--hs-accent,#2f81f7);}',
    '#hs-desktop .d-tile .name{font-size:12.5px;font-weight:600;}',
    '#hs-desktop .d-tile .desc{font-size:11px;line-height:1.45;color:var(--hs-dim,#8b949e);}',
    '#hs-desktop .d-apps{max-width:920px;margin:26px auto 0;}',
    '#hs-desktop .d-apps-head{display:flex;align-items:baseline;gap:8px;margin-bottom:8px;}',
    '#hs-desktop .d-apps-head strong{font-size:12.5px;font-weight:600;}',
    '#hs-desktop .d-apps-hint{font-size:11px;color:var(--hs-dim,#8b949e);}',
    '#hs-desktop .d-app{position:relative;padding:0;}',
    '#hs-desktop .d-app-open{display:flex;flex-direction:column;gap:4px;width:100%;padding:10px 12px;border:0;',
    'background:transparent;color:inherit;text-align:left;cursor:pointer;font-family:inherit;}',
    '#hs-desktop .d-app-x{position:absolute;top:5px;right:5px;width:18px;height:18px;border-radius:4px;',
    'border:1px solid var(--hs-border,#30363d);background:var(--hs-panel2,#21262d);color:var(--hs-dim,#8b949e);',
    'font-size:10px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s;}',
    '#hs-desktop .d-app:hover .d-app-x{opacity:1;}',
    '#hs-desktop .d-add{border-style:dashed;align-items:center;justify-content:center;color:var(--hs-dim,#8b949e);}',
    '#hs-desktop .d-app-form{grid-column:span 2;display:flex;flex-direction:column;gap:7px;padding:10px;',
    'border:1px solid var(--hs-border,#30363d);border-radius:6px;background:var(--hs-panel,#161b22);}',
    '#hs-desktop .d-app-form input,#hs-desktop .d-app-form textarea{padding:5px 8px;border:1px solid var(--hs-border,#30363d);border-radius:6px;',
    'background:var(--hs-bg,#0a0a0a);color:var(--hs-text,#ededed);font-family:inherit;font-size:12px;outline:none;resize:vertical;}',
    '#hs-desktop .d-app-row{display:flex;gap:6px;align-items:center;}',
    '#hs-desktop .d-kind{display:flex;gap:4px;flex:0 0 auto;}',
    '#hs-desktop .d-kind .d-btn{padding:4px 8px;}',
    '#hs-embed{position:fixed;inset:0;z-index:9600;display:flex;flex-direction:column;background:var(--hs-bg,#0a0a0a);',
    'color:var(--hs-text,#ededed);font-family:var(--hs-font,"Segoe UI",Helvetica,Arial,sans-serif);}',
    '#hs-embed .e-bar{display:flex;align-items:center;gap:9px;padding:7px 10px;font-size:12.5px;',
    'border-bottom:1px solid var(--hs-border,#262626);background:var(--hs-panel,#111111);}',
    '#hs-embed .e-name{font-weight:600;}',
    '#hs-embed .e-url{font-size:11.5px;color:var(--hs-dim,#8f8f8f);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '#hs-embed iframe{flex:1;width:100%;border:0;min-height:0;background:#fff;}',
    '#hs-update{position:fixed;inset:0;z-index:9700;display:flex;align-items:center;justify-content:center;padding:16px;',
    'background:rgba(0,0,0,.62);font-family:var(--hs-font,"Segoe UI",Helvetica,Arial,sans-serif);}',
    '#hs-update .u-card{display:flex;flex-direction:column;width:100%;max-width:560px;max-height:84vh;overflow:hidden;',
    'border:1px solid var(--hs-border,#262626);border-radius:6px;background:var(--hs-panel,#111111);color:var(--hs-text,#ededed);}',
    '#hs-update .u-top{display:flex;align-items:center;gap:8px;padding:9px 12px;font-size:13px;font-weight:600;',
    'border-bottom:1px solid var(--hs-border,#262626);}',
    '#hs-update .u-body{overflow:auto;padding:12px;}',
    '#hs-update .u-row{display:flex;align-items:center;gap:8px;padding:9px 11px;margin-bottom:12px;border-radius:6px;',
    'border:1px solid var(--hs-border,#262626);background:var(--hs-bg,#0a0a0a);font-size:12px;}',
    '#hs-update .u-rel{padding:9px 11px;margin-bottom:8px;border-radius:6px;border:1px solid var(--hs-border,#262626);background:var(--hs-bg,#0a0a0a);}',
    '#hs-update .u-rel b{font-size:12px;}',
    '#hs-update .u-rel .v{font-family:var(--hs-mono,monospace);font-size:11px;color:var(--hs-accent,#2f81f7);}',
    '#hs-update .u-rel .d{font-size:11px;color:var(--hs-dim,#8f8f8f);}',
    '#hs-update ul{margin:6px 0 0;padding-left:16px;font-size:11.5px;line-height:1.6;color:var(--hs-dim,#8f8f8f);}',
    '#hs-update .u-foot{display:flex;align-items:center;gap:8px;padding:9px 12px;font-size:11.5px;',
    'color:var(--hs-dim,#8f8f8f);border-top:1px solid var(--hs-border,#262626);}',
    '#hs-desktop .d-taskbar{display:flex;align-items:center;gap:6px;height:46px;padding:0 10px;',
    'border-top:1px solid var(--hs-border,#30363d);background:var(--hs-panel,#161b22);position:relative;}',
    '#hs-desktop .d-start{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:6px;font-size:12px;',
    'font-weight:600;color:var(--hs-text,#e6edf3);background:var(--hs-panel2,#21262d);',
    'border:1px solid var(--hs-border,#30363d);cursor:pointer;font-family:inherit;}',
    '#hs-desktop .d-start:hover{background:var(--hs-panel3,#30363d);}',
    '#hs-desktop .d-clock{margin-left:auto;text-align:right;font-size:11px;line-height:1.35;color:var(--hs-dim,#8b949e);}',
    '#hs-desktop .d-clock b{display:block;font-size:12.5px;font-weight:600;color:var(--hs-text,#e6edf3);}',
    '#hs-desktop .d-menu{position:absolute;left:10px;bottom:52px;width:260px;max-height:62vh;overflow:auto;',
    'padding:5px;border-radius:6px;background:var(--hs-panel,#161b22);border:1px solid var(--hs-border,#30363d);',
    'box-shadow:0 12px 32px rgba(1,4,9,.6);display:none;}',
    '#hs-desktop .d-menu.open{display:block;}',
    '#hs-desktop .d-menu button{display:flex;align-items:center;gap:8px;width:100%;padding:6px 9px;border:0;border-radius:5px;',
    'background:transparent;color:var(--hs-text,#e6edf3);font-size:12px;text-align:left;cursor:pointer;font-family:inherit;}',
    '#hs-desktop .d-menu button:hover{background:var(--hs-panel2,#21262d);}',
    '#hs-desktop .d-body{padding-bottom:132px;}',
    '#hs-desktop .d-dock{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;display:flex;align-items:flex-end;gap:6px;padding:8px 10px;border:1px solid var(--hs-border,#30363d);border-radius:18px;background:color-mix(in srgb,var(--hs-panel,#161b22) 82%,transparent);backdrop-filter:blur(14px);box-shadow:0 18px 50px rgba(0,0,0,.5);z-index:6;}',
    '#hs-desktop .d-dock button{width:44px;height:44px;border-radius:12px;border:0;background:var(--hs-panel2,#21262d);color:var(--hs-text,#e6edf3);font-size:19px;cursor:pointer;transition:transform .15s;}',
    '#hs-desktop .d-dock button:hover{transform:translateY(-6px) scale(1.1);}',
    '#hs-desktop .d-task{position:absolute;left:50%;transform:translateX(-50%);bottom:74px;display:flex;gap:6px;align-items:center;padding:6px 8px;border:1px solid var(--hs-border,#30363d);border-radius:999px;background:var(--hs-panel,#161b22);z-index:6;max-width:92vw;overflow:auto;}',
    '#hs-desktop .d-task button{display:flex;align-items:center;gap:6px;border:1px solid var(--hs-border,#30363d);border-radius:999px;background:var(--hs-panel2,#21262d);color:var(--hs-text,#e6edf3);font-size:11.5px;padding:4px 10px;cursor:pointer;white-space:nowrap;}',
    '#hs-desktop .d-task button:hover{border-color:var(--hs-accent,#58a6ff);}',
    '#hs-wins{position:absolute;inset:0;z-index:7;pointer-events:none;}',
    '#hs-wins .w-win{position:absolute;left:3vw;right:3vw;top:54px;bottom:128px;display:flex;flex-direction:column;border:1px solid var(--hs-border,#30363d);border-radius:16px;overflow:hidden;background:var(--hs-panel,#161b22);box-shadow:0 30px 80px rgba(0,0,0,.6);pointer-events:auto;}',
    '#hs-wins .w-bar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--hs-border,#30363d);background:var(--hs-panel2,#21262d);font-size:12px;color:var(--hs-text,#e6edf3);}',
    '#hs-wins .w-bar .g{flex:1;}',
    '#hs-wins .w-bar button{border:1px solid var(--hs-border,#30363d);border-radius:8px;background:transparent;color:var(--hs-text,#e6edf3);font-size:12px;padding:2px 8px;cursor:pointer;}',
    '#hs-wins .w-bar button:hover{border-color:var(--hs-accent,#58a6ff);}',
    '#hs-wins iframe{flex:1;border:0;width:100%;background:#fff;}',
    '@media (max-width:560px){#hs-desktop .d-body{padding:16px 12px 16px;}#hs-desktop .d-grid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));}}',
  ].join('');

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var tag = document.createElement('style');
    tag.id = STYLE_ID;
    tag.textContent = CSS;
    document.head.appendChild(tag);
  }

  function tile(item) {
    var btn = HS.el('button', { class: 'd-tile', type: 'button', title: item.desc || item.name });
    btn.appendChild(HS.el('span', { class: 'ico', text: item.icon || '▢' }));
    btn.appendChild(HS.el('span', { class: 'name', text: item.name }));
    btn.appendChild(HS.el('span', { class: 'desc', text: item.desc || '' }));
    btn.addEventListener('click', function () {
      if (!item.keep) hide();
      try { item.run(); } catch (e) { if (window.console) console.error(e); }
    });
    return btn;
  }

  function menuButton(item) {
    var btn = HS.el('button', { type: 'button' });
    btn.appendChild(HS.el('span', { text: item.icon || '▢' }));
    btn.appendChild(HS.el('span', { text: item.name }));
    btn.addEventListener('click', function () {
      menuOpen = false;
      if (menu) menu.classList.remove('open');
      if (item.run) item.run();
      hide();
    });
    return btn;
  }

  /* Minnit chat — the same embed the app uses, rendered in its own iframe. */
  var CHAT_HTML = [
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<title>Chatroom</title>',
    '<style>',
    'html,body{margin:0;height:100%;background:#0d1117;color:#e6edf3;',
    'font:13px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    'body{display:flex;flex-direction:column;gap:8px;padding:10px;box-sizing:border-box}',
    '.powered-by-minnit{margin:0;font-size:11px;text-align:center}',
    '.powered-by-minnit a{color:#8b949e;text-decoration:none}',
    '.powered-by-minnit a:hover{color:#e6edf3}',
    '</style></head><body>',
    '<script src="https://minnit.chat/js/embed.js?c=1793238146" defer></' + 'script>',
    '<span style="display:none" class="minnit-chat-sembed"',
    ' data-chatname="https://organizations.minnit.chat/821935167946636/c/Main?embed"',
    ' data-style="width:100%; height:500px; max-height:90vh;" data-version="1.56">Chat</span>',
    '<p class="powered-by-minnit"><a href="https://minnit.chat" target="_blank" rel="noreferrer">Chatroom embedded via Minnit Chat</a></p>',
    '</body></html>'
  ].join('');

  /* Windows, dock and taskbar on the desktop home. */
  var wins = [];
  var dockOn = true;
  var dockPins = [];
  var dockRuns = {};
  var DOCK_APPS = [
    { id: 'studio', icon: '▶', name: 'Studio' },
    { id: 'chatroom', icon: '💬', name: 'Chatroom' },
    { id: 'templates', icon: '▤', name: 'Templates' },
    { id: 'storage', icon: '🗄', name: 'Key storage' },
    { id: 'settings', icon: '⚙', name: 'Settings' },
    { id: 'terminal', icon: '▮', name: 'Terminal' },
    { id: 'themes', icon: '🎨', name: 'Themes' },
    { id: 'monitor', icon: '📈', name: 'Monitor' },
    { id: 'account', icon: '👤', name: 'Account' },
    { id: 'newtab', icon: '⧉', name: 'New tab' }
  ];

  function openChat() {
    openEmbed({ id: 'chatroom', name: 'Chatroom', kind: 'html', html: CHAT_HTML });
  }

  function paintDock() {
    var hostEl = document.getElementById('hs-desktop');
    if (!hostEl) return;
    var old = document.getElementById('hs-dockwrap');
    if (old) old.remove();
    var wrap = HS.el('div', { id: 'hs-dockwrap' });
    wrap.style.position = 'absolute';
    wrap.style.inset = 'auto 0 0 0';
    wrap.style.zIndex = '8';
    if (wins.length) {
      var task = HS.el('div', { class: 'd-task' });
      wins.forEach(function (w) {
        var b = HS.el('button', { type: 'button', text: (w.min ? '▢ ' : '— ') + w.name, title: w.min ? 'Restore' : 'Minimize' });
        b.addEventListener('click', function () {
          w.min = !w.min;
          w.node.style.display = w.min ? 'none' : 'flex';
          paintDock();
        });
        task.appendChild(b);
      });
      wrap.appendChild(task);
    }
    if (dockOn) {
      var dock = HS.el('div', { class: 'd-dock' });
      DOCK_APPS.filter(function (a) { return dockPins.indexOf(a.id) >= 0 && dockRuns[a.id]; }).forEach(function (a) {
        var b = HS.el('button', { type: 'button', text: a.icon, title: a.name });
        b.addEventListener('click', function () {
          try { dockRuns[a.id](); } catch (e) { if (window.console) console.error(e); }
        });
        dock.appendChild(b);
      });
      wrap.appendChild(dock);
    }
    hostEl.appendChild(wrap);
  }

  function show(api) {
    injectStyles();
    hide();
    api = api || {};
    var items = [
      { icon: '▶', name: 'Open Studio', desc: 'Your editor, files, preview and terminal.', run: api.openStudio },
      { icon: '＋', name: 'New HTML file', desc: 'Start a fresh page in a new tab.', run: api.newFile },
      { icon: '▤', name: 'Templates', desc: 'Ready-made pages, CSS and JS.', run: api.templates },
      { icon: '🔖', name: 'Snippet library', desc: 'Reusable blocks you saved.', run: api.snippets },
      { icon: '▮', name: 'Terminal', desc: 'Run HSL commands and manage keys.', run: api.terminal },
      { icon: '🎨', name: 'Theme gallery', desc: 'Switch or build a personal theme.', run: api.themes },
      { icon: '🗄', name: 'Key storage', desc: 'Everything this key saved.', run: api.storage },
      { icon: '📈', name: 'System monitor', desc: 'Browser and studio diagnostics.', run: api.monitor },
      { icon: '👤', name: 'User account', desc: 'Your key, tier and storage.', run: api.account },
      { icon: '⧉', name: 'Open in new tab', desc: 'The page in the viewer shell.', run: api.newTab },
      { icon: '⚙', name: 'Settings', desc: 'Appearance, layout and plugins.', run: api.settings },
      { icon: '⟳', name: 'Update app', desc: 'v' + APP_VERSION + ' · get the latest version and read the logs.', run: function () { showUpdate(); } },
      { icon: '🔒', name: 'Lock', desc: 'Sign out of this session.', run: api.lock },
    ];

    /* The Chatroom is open to everyone; the owner console stays owner only. */
    items.splice(5, 0, {
      icon: '💬',
      name: 'Chatroom',
      desc: 'Minnit chat, open to everyone.',
      keep: true,
      run: openChat,
    });
    if (api.tier === 'owner') {
      items.push({
        icon: '🛡',
        name: 'Owner console',
        desc: 'Keys, storage and workspace counts.',
        run: function () { if (api.account) api.account(); },
      });
    }

    host = HS.el('div', { id: 'hs-desktop' });

    var top = HS.el('div', { class: 'd-top' });
    var brand = HS.el('div', { class: 'd-brand' });
    brand.appendChild(HS.el('span', { class: 'd-mark', text: '</>' }));
    brand.appendChild(HS.el('span', { text: api.appName || 'HTML Studio' }));
    top.appendChild(brand);
    top.appendChild(HS.el('span', { class: 'd-grow' }));
    top.appendChild(HS.el('span', { class: 'd-chip', text: 'tier · ' + (api.tier || 'guest') }));
    if (api.keyLabel) top.appendChild(HS.el('span', { class: 'd-chip', text: api.keyLabel }));
    var lockBtn = HS.el('button', { class: 'd-btn', type: 'button', text: '🔒 Lock' });
    lockBtn.addEventListener('click', function () { if (api.lock) api.lock(); hide(); });
    top.appendChild(lockBtn);
    host.appendChild(top);

    var body = HS.el('div', { class: 'd-body' });
    var head = HS.el('div', { class: 'd-head' });
    head.appendChild(HS.el('h1', { text: 'Workspace' }));
    head.appendChild(HS.el('p', {
      text: (api.files || 0) + ' files and ' + (api.snippets || 0) + ' snippets here. Every key keeps its own storage.',
    }));
    body.appendChild(head);

    var grid = HS.el('div', { class: 'd-grid' });
    items.forEach(function (item) { grid.appendChild(tile(item)); });
    body.appendChild(grid);

    /* Dock and taskbar state comes from the studio settings. */
    dockOn = api.dockOn !== false;
    dockPins = Array.isArray(api.dockPinned) && api.dockPinned.length ? api.dockPinned : ['studio', 'chatroom', 'templates', 'storage', 'settings'];
    dockRuns = {
      studio: api.openStudio, chatroom: openChat, templates: api.templates, storage: api.storage,
      settings: api.settings, terminal: api.terminal, themes: api.themes, monitor: api.monitor,
      account: api.account, newtab: api.newTab,
    };
    if (api.bgImage) {
      var dim = Math.max(0, Math.min(80, Number(api.bgDim) || 0)) / 100;
      host.style.backgroundImage = 'linear-gradient(rgba(0,0,0,' + dim + '),rgba(0,0,0,' + dim + ')), url("' + api.bgImage + '")';
      host.style.backgroundSize = 'cover';
      host.style.backgroundPosition = 'center';
    }

    /* Personal apps live in this key's storage, so the same key on another
       device shows the same apps once its storage script is in the build. */
    var appsSection = HS.el('div', { class: 'd-apps' });
    var appsHead = HS.el('div', { class: 'd-apps-head' });
    appsHead.appendChild(HS.el('strong', { text: 'Your apps' }));
    appsHead.appendChild(HS.el('span', {
      class: 'd-apps-hint',
      text: api.key ? 'saved in this key\'s storage' : 'enter a key to keep personal apps',
    }));
    appsSection.appendChild(appsHead);
    var appsGrid = HS.el('div', { class: 'd-grid' });
    appsSection.appendChild(appsGrid);
    body.appendChild(appsSection);
    host.appendChild(body);

    function readApps() {
      if (!api.key || !window.HSKV) return [];
      var store = window.HSKV.read(api.key);
      var list = (store.entries || {}).__apps;
      return Array.isArray(list) ? list : [];
    }
    function saveApps(list) {
      if (!api.key || !window.HSKV) return;
      var store = window.HSKV.read(api.key);
      var entries = Object.assign({}, store.entries || {});
      entries.__apps = list;
      window.HSKV.write(api.key, entries);
    }
    function paintApps() {
      appsGrid.innerHTML = '';
      readApps().forEach(function (app) {
        var box = HS.el('div', { class: 'd-tile d-app' });
        var isHtml = app.kind === 'html';
        var open = HS.el('button', { class: 'd-app-open', type: 'button', title: isHtml ? 'HTML embed' : app.url });
        open.appendChild(HS.el('span', { class: 'ico', text: isHtml ? '⟨⟩' : '▣' }));
        open.appendChild(HS.el('span', { class: 'name', text: app.name }));
        open.appendChild(HS.el('span', {
          class: 'desc',
          text: isHtml ? 'HTML embed' : String(app.url || '').replace(/^https?:\/\//, '').slice(0, 42),
        }));
        open.addEventListener('click', function () { openEmbed(app); });
        box.appendChild(open);
        var rm = HS.el('button', { class: 'd-app-x', type: 'button', text: '✕', title: 'Remove app' });
        rm.addEventListener('click', function (e) {
          e.stopPropagation();
          saveApps(readApps().filter(function (a) { return a.id !== app.id; }));
          paintApps();
        });
        box.appendChild(rm);
        appsGrid.appendChild(box);
      });
      if (!api.key) return;
      var add = HS.el('button', { class: 'd-tile d-add', type: 'button' });
      add.appendChild(HS.el('span', { class: 'ico', text: '＋' }));
      add.appendChild(HS.el('span', { class: 'name', text: 'Add app' }));
      add.appendChild(HS.el('span', { class: 'desc', text: 'Name and link, saved to this key' }));
      add.addEventListener('click', showForm);
      appsGrid.appendChild(add);
    }
    function showForm() {
      appsGrid.innerHTML = '';
      var form = HS.el('form', { class: 'd-app-form' });
      var nameInput = HS.el('input', { placeholder: 'App name' });
      form.appendChild(nameInput);

      /* URL or a pasted HTML page — the choice sits right next to the URL field. */
      var kind = 'url';
      var row2 = HS.el('div', { class: 'd-app-row' });
      var urlInput = HS.el('input', { placeholder: 'https://example.com' });
      urlInput.style.flex = '1';
      var htmlInput = HS.el('textarea', { rows: '5', placeholder: '<h1>My app</h1>' });
      htmlInput.style.display = 'none';
      var toggle = HS.el('div', { class: 'd-kind' });
      [['url', 'URL'], ['html', 'HTML']].forEach(function (pair) {
        var b = HS.el('button', { class: 'd-btn' + (pair[0] === 'url' ? ' primary' : ''), type: 'button', text: pair[1], 'data-kind': pair[0] });
        b.addEventListener('click', function () {
          kind = pair[0];
          urlInput.style.display = kind === 'url' ? '' : 'none';
          htmlInput.style.display = kind === 'html' ? '' : 'none';
          Array.prototype.forEach.call(toggle.children, function (c, i) {
            c.className = 'd-btn' + ((i === 0 ? 'url' : 'html') === kind ? ' primary' : '');
          });
        });
        toggle.appendChild(b);
      });
      row2.appendChild(toggle);
      row2.appendChild(urlInput);
      form.appendChild(row2);
      form.appendChild(htmlInput);
      var row = HS.el('div', { class: 'd-app-row' });
      var saveBtn = HS.el('button', { class: 'd-btn primary', type: 'submit', text: 'Add app' });
      var cancel = HS.el('button', { class: 'd-btn', type: 'button', text: 'Cancel' });
      cancel.addEventListener('click', paintApps);
      row.appendChild(saveBtn);
      row.appendChild(cancel);
      form.appendChild(row);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = nameInput.value.trim();
        if (!name) return;
        var id = 'app_' + Date.now().toString(36);
        if (kind === 'html') {
          if (!htmlInput.value.trim()) return;
          saveApps(readApps().concat([{ id: id, name: name, kind: 'html', html: htmlInput.value }]));
        } else {
          var url = urlInput.value.trim();
          if (!url) return;
          if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
          saveApps(readApps().concat([{ id: id, name: name, kind: 'url', url: url }]));
        }
        paintApps();
      });
      appsGrid.appendChild(form);
      nameInput.focus();
    }
    paintApps();

    var bar = HS.el('div', { class: 'd-taskbar' });
    var start = HS.el('button', { class: 'd-start', type: 'button' });
    start.appendChild(HS.el('span', { text: '❖' }));
    start.appendChild(HS.el('span', { text: 'Start' }));
    bar.appendChild(start);

    var clock = HS.el('div', { class: 'd-clock' });
    var timeEl = HS.el('b', { text: '' });
    var dateEl = HS.el('span', { text: '' });
    clock.appendChild(timeEl);
    clock.appendChild(dateEl);
    bar.appendChild(clock);

    menu = HS.el('div', { class: 'd-menu' });
    items.forEach(function (item) { menu.appendChild(menuButton(item)); });
    bar.appendChild(menu);
    start.addEventListener('click', function () {
      menuOpen = !menuOpen;
      menu.classList.toggle('open', menuOpen);
    });
    host.appendChild(bar);

    function paintClock() {
      var now = new Date();
      timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      dateEl.textContent = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    }
    paintClock();
    clockTimer = setInterval(paintClock, 15000);

    document.body.appendChild(host);
    paintDock();
    return host;
  }

  /* ---------------- update center ---------------- */
  var APP_VERSION = '1.9.0';
  var VERSION_KEY = 'hs_app_version';
  var UPDATE_LOG = [
    { version: '1.9.0', date: '2026-12-04', title: 'Chatroom for everyone, dock, wallpaper, new viewer', notes: [
      'The Chatroom is open to every key, not just the owner.',
      'Wallpaper: set any image or GIF URL in Settings, with a dim slider.',
      'Desktop home has a floating dock of pinned apps and a taskbar; apps minimize and restore.',
      'The viewer has a left sidebar that stays collapsed until you open it, plus a JavaScript injector saved to your key.',
    ] },
    { version: '1.8.0', date: '2026-12-04', title: 'Owner apps and the Chatroom', notes: [
      'Owner-only apps on the desktop home: Chatroom, Owner console.',
      'The Chatroom embeds the Minnit chat in its own frame, same embed as the app.',
    ] },
    { version: '1.7.1', date: '2026-12-04', title: 'Not responding notice and a stable viewer tab', notes: [
      'A notice now appears when the studio freezes or drops below 15 fps, with Wait and Reload.',
      'New tabs open the viewer on a real page instead of about:blank, so the tab no longer closes itself.',
      'Viewer problems are printed in the tab instead of leaving it blank.',
    ] },
    { version: '1.7.0', date: '2026-12-03', title: 'Terminal history and project sessions', notes: [
      'Every command you run is saved to your access key and follows you to other devices.',
      'A history panel lists your commands and runs any of them again in one click.',
      'Project sessions: keep several projects open and switch between them in the top bar.',
      'The standalone build is on v1.7.0 with the same history and sessions.',
    ] },
    { version: '1.6.0', date: '2026-12-03', title: 'Browser-style tabs', notes: [
      'Editor tabs look like a browser: a vertical sidebar with icons, close buttons and a New tab row.',
      'Switch between horizontal and vertical tabs right from the tab bar.',
      'The vertical sidebar collapses to an icon strip.',
      'The standalone GitHub build has the same tabs and the 1.6.0 update.',
    ] },
    { version: '1.5.0', date: '2026-12-03', title: 'Neutral dark theme, in-studio apps', notes: [
      'GitHub Dark is a true neutral grey now — no blue tint.',
      'Personal apps open inside the studio instead of a new tab.',
      'Apps can be a link or a pasted HTML page.',
      'Added this update center with the full update log.',
    ] },
    { version: '1.4.0', date: '2026-12-02', title: 'Key storage and personal apps', notes: [
      'Each access key keeps its own storage and shares it across devices.',
      'Personal apps saved to the key show on the home page.',
    ] },
    { version: '1.3.0', date: '2026-12-01', title: 'Key blocking', notes: [
      'Blocked keys see a full-screen notice with the reason you set.',
    ] },
    { version: '1.2.0', date: '2026-11-30', title: 'GitHub Primer interface', notes: [
      'Primer colours, borders and type across the studio.',
      'Dark, Dimmed, Light and High Contrast themes.',
    ] },
    { version: '1.1.0', date: '2026-11-29', title: 'Desktop home and standalone build', notes: [
      'Desktop home with workspace tiles and a start menu.',
      'Standalone build download on the home page.',
    ] },
    { version: '1.0.0', date: '2026-11-27', title: 'First release', notes: [
      'Tabs, minimap, live preview, terminal, snippets and plugins.',
    ] },
  ];

  function showUpdate() {
    var old = document.getElementById('hs-update');
    if (old) old.remove();
    var wrap = HS.el('div', { id: 'hs-update' });
    var card = HS.el('div', { class: 'u-card' });

    var top = HS.el('div', { class: 'u-top' });
    top.appendChild(HS.el('span', { text: '⟳ Update center' }));
    var grow = HS.el('span', { class: 'd-grow', style: { flex: '1' } });
    top.appendChild(grow);
    var closeX = HS.el('button', { class: 'd-btn', type: 'button', text: '✕' });
    closeX.addEventListener('click', function () { wrap.remove(); });
    top.appendChild(closeX);
    card.appendChild(top);

    var body = HS.el('div', { class: 'u-body' });
    var seen = HS.readLS(VERSION_KEY, null);
    var pending = !!seen && seen !== APP_VERSION;
    var row = HS.el('div', { class: 'u-row' });
    row.appendChild(HS.el('span', { text: 'Installed v' + (seen || APP_VERSION) + ' · latest v' + APP_VERSION }));
    row.appendChild(HS.el('span', { style: { flex: '1' } }));
    row.appendChild(HS.el('span', { text: pending ? 'update available' : 'up to date', style: { color: 'var(--hs-accent)' } }));
    body.appendChild(row);
    body.appendChild(HS.el('h3', { text: 'Update logs', style: { fontSize: '12.5px', margin: '0 0 8px' } }));
    UPDATE_LOG.forEach(function (rel) {
      var item = HS.el('div', { class: 'u-rel' });
      var head2 = HS.el('div', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' } });
      head2.appendChild(HS.el('span', { class: 'v', text: 'v' + rel.version }));
      head2.appendChild(HS.el('b', { text: rel.title }));
      head2.appendChild(HS.el('span', { class: 'd', text: rel.date, style: { marginLeft: 'auto' } }));
      item.appendChild(head2);
      var ul = HS.el('ul');
      rel.notes.forEach(function (note) { ul.appendChild(HS.el('li', { text: note })); });
      item.appendChild(ul);
      body.appendChild(item);
    });
    card.appendChild(body);

    var foot = HS.el('div', { class: 'u-foot' });
    foot.appendChild(HS.el('span', { text: pending ? 'v' + APP_VERSION + ' is ready' : 'You are on the newest version' }));
    foot.appendChild(HS.el('span', { style: { flex: '1' } }));
    var later = HS.el('button', { class: 'd-btn', type: 'button', text: 'Close' });
    later.addEventListener('click', function () { wrap.remove(); });
    foot.appendChild(later);
    var now = HS.el('button', { class: 'd-btn primary', type: 'button', text: '⟳ Update now' });
    now.addEventListener('click', function () {
      HS.writeLS(VERSION_KEY, APP_VERSION);
      window.location.reload();
    });
    foot.appendChild(now);
    card.appendChild(foot);

    wrap.appendChild(card);
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) wrap.remove(); });
    document.body.appendChild(wrap);
  }

  /* A personal app opened as an embed inside the studio. */
  function openEmbed(app) {
    if (!app) return;
    var hostEl = document.getElementById('hs-desktop');
    var existing = null;
    for (var i = 0; i < wins.length; i += 1) if (wins[i].id === app.id) existing = wins[i];
    if (existing) {
      existing.min = false;
      existing.node.style.display = 'flex';
      paintDock();
      return;
    }
    var layer = document.getElementById('hs-wins');
    if (!layer) {
      layer = HS.el('div', { id: 'hs-wins' });
      (hostEl || document.body).appendChild(layer);
    }
    var node = HS.el('div', { class: 'w-win' });
    var bar = HS.el('div', { class: 'w-bar' });
    bar.appendChild(HS.el('span', { text: app.name }));
    bar.appendChild(HS.el('span', { class: 'g' }));
    if (app.kind !== 'html') {
      var ext = HS.el('button', { type: 'button', text: '↗ New tab' });
      ext.addEventListener('click', function () { window.open(app.url, '_blank', 'noopener'); });
      bar.appendChild(ext);
    }
    var min = HS.el('button', { type: 'button', text: '—', title: 'Minimize' });
    var close = HS.el('button', { type: 'button', text: '✕', title: 'Close' });
    bar.appendChild(min);
    bar.appendChild(close);
    var frame = HS.el('iframe', { title: app.name, sandbox: 'allow-scripts allow-forms allow-popups allow-modals allow-same-origin' });
    if (app.kind === 'html') frame.srcdoc = app.html || '';
    else frame.src = app.url;
    node.appendChild(bar);
    node.appendChild(frame);
    layer.appendChild(node);
    var rec = { id: app.id || ('app_' + Date.now()), name: app.name, node: node, min: false };
    wins.push(rec);
    min.addEventListener('click', function () { rec.min = true; node.style.display = 'none'; paintDock(); });
    close.addEventListener('click', function () {
      wins = wins.filter(function (w) { return w !== rec; });
      node.remove();
      paintDock();
    });
    paintDock();
  }

  function hide() {
    if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
    menuOpen = false;
    menu = null;
    wins = [];
    if (host) { host.remove(); host = null; }
  }

  function isOpen() { return !!host; }

  window.HSDesktop = { show: show, hide: hide, isOpen: isOpen };
})(window.HS);
