/* HTML Studio — pop-out viewer ("the OS" for one opened file).
 * ---------------------------------------------------------------------------
 * Every "New tab" opens this shell around the page instead of a bare document:
 *   viewer/viewer.js      this file — shell, Mint-style menu, taskbar, panels
 *   viewer/README.md      what each menu section does
 *
 * The shell never touches the page's own DOM tree except through the iframe,
 * and everything it saves goes to the signed-in key's store through
 * postMessage('hs-key-store'), so each key keeps its own data:
 *   viewer.settings    theme, accent, transparency, font, toggles
 *   viewer.recent      recently opened files (name, size, time, source)
 *   viewer.snapshots   saved page states (time travel)
 *   viewer.bookmarks   bookmarked pages
 *   viewer.notes       notes panel text
 *   viewer.todos       to-do widget items
 *   viewer.css         custom CSS injector
 *   ls:<file>          the page's own localStorage, kept per file
 */
(function () {
  'use strict';

  var SELF = (document.currentScript && document.currentScript.src) || 'viewer/viewer.js';

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  var CSS = [
    ':root{--bg:#15181d;--panel:#2b2f36;--panel2:#23272e;--border:#3b4048;--text:#e6e9ee;--dim:#a2aab5;--accent:#8ab4f8;--accentText:#0b0f19;--blur:14px;--alpha:.06;--radius:16px;--font:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--mono:ui-monospace,Menlo,monospace}',
    '*{box-sizing:border-box}',
    'html,body{margin:0;height:100%;overflow:hidden;background:var(--bg);color:var(--text);font-family:var(--font)}',
    '#v-shell{display:flex;flex-direction:row;height:100%}',
    '.v-main{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0}',
    '.v-rail{display:flex;flex-direction:column;align-items:center;gap:6px;width:56px;flex:0 0 56px;padding:8px 6px;background:var(--panel);border-right:1px solid var(--border);overflow-y:auto;overflow-x:hidden;transition:width .18s ease}',
    '.v-rail.open{width:198px;flex:0 0 198px;align-items:stretch}',
    '.v-railbtn{display:flex;align-items:center;gap:10px;height:38px;flex:0 0 38px;padding:0 10px;border-radius:12px;border:0;background:transparent;color:var(--text);font-size:15px;cursor:pointer;white-space:nowrap;justify-content:center}',
    '.v-rail.open .v-railbtn{justify-content:flex-start}',
    '.v-railbtn:hover{background:var(--panel2)}',
    '.v-railbtn i{font-style:normal;font-size:12px;color:var(--dim);display:none}',
    '.v-rail.open .v-railbtn i{display:inline}',
    '.v-railsplit{flex:1}',
    '.v-bar{display:flex;align-items:center;gap:10px;height:42px;padding:0 10px;background:var(--panel);background:color-mix(in srgb,var(--panel) calc(100% - var(--alpha)*100%),transparent);border-bottom:1px solid var(--border);backdrop-filter:blur(var(--blur))}',
    '.v-brand{font-size:12.5px;letter-spacing:.02em;color:var(--dim)}',
    '.v-brand b{color:var(--text)}',
    '.v-brand span{opacity:.7}',
    '.v-file{font-size:12.5px;padding:3px 9px;border-radius:999px;background:var(--panel2);border:1px solid var(--border)}',
    '.v-grow{flex:1}',
    '.v-inspect{font:11.5px/1.4 var(--mono);color:var(--accent);max-width:46%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '.v-meter{display:flex;gap:8px;font:11px/1 var(--mono);color:var(--dim)}',
    '.v-meter b{color:var(--text);font-weight:500}',
    '.v-btn{height:28px;padding:0 10px;border-radius:8px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:12px var(--font);cursor:pointer}',
    '.v-btn:hover{border-color:var(--accent)}',
    '.v-btn.primary{background:var(--accent);color:var(--accentText);border-color:transparent;font-weight:600}',
    '.v-menu-btn{height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:12.5px var(--font);cursor:pointer;display:flex;align-items:center;gap:7px}',
    '.v-menu-btn:hover{border-color:var(--accent)}',
    '.v-menu-btn .dot{width:7px;height:7px;border-radius:999px;background:var(--accent)}',
    '.v-stage{position:relative;flex:1;display:flex;gap:8px;padding:8px;min-height:0;background:radial-gradient(900px 500px at 50% -10%,color-mix(in srgb,var(--accent) 12%,transparent),transparent 60%),var(--bg)}',
    '.v-frame-box{flex:1;min-width:0;border-radius:var(--radius);overflow:hidden;border:1px solid var(--border);background:#fff;box-shadow:0 18px 60px rgba(0,0,0,.45)}',
    '.v-frame-box iframe{width:100%;height:100%;border:0;display:block;background:#fff}',
    '.v-taskbar{display:flex;align-items:center;gap:8px;height:46px;padding:0 10px;background:var(--panel);background:color-mix(in srgb,var(--panel) calc(100% - var(--alpha)*100%),transparent);border-top:1px solid var(--border);backdrop-filter:blur(var(--blur))}',
    '.v-task{display:flex;align-items:center;gap:6px;height:30px;padding:0 11px;border-radius:8px;border:1px solid transparent;background:var(--panel2);color:var(--text);font:12px var(--font);cursor:pointer;max-width:190px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '.v-task:hover{border-color:var(--accent)}',
    '.v-task.start{background:var(--accent);color:var(--accentText);font-weight:600}',
    '.v-sep{width:1px;height:22px;background:var(--border)}',
    '.v-clock{font:12px var(--mono);color:var(--dim)}',
    '#v-menu{position:fixed;top:48px;right:10px;width:min(760px,calc(100vw - 24px));height:min(560px,calc(100vh - 110px));display:none;grid-template-columns:74px 232px minmax(0,1fr);overflow:hidden;border-radius:var(--radius);border:1px solid var(--border);background:var(--panel);background:color-mix(in srgb,var(--panel) calc(100% - var(--alpha)*100%),transparent);backdrop-filter:blur(var(--blur));box-shadow:0 30px 90px rgba(0,0,0,.6);z-index:60}',
    '#v-menu.open{display:grid}',
    '.v-rail{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 0;background:var(--panel2);border-right:1px solid var(--border);overflow-y:auto;overflow-x:hidden;min-height:0}',
    '.v-rail button{width:52px;height:48px;border-radius:12px;border:1px solid transparent;background:transparent;color:var(--text);font-size:18px;cursor:pointer;display:grid;place-items:center;gap:2px}',
    '.v-rail button i{font-style:normal;font-size:9.5px;color:var(--dim);line-height:1}',
    '.v-rail button.on{background:var(--panel);border-color:var(--border)}',
    '.v-cats{padding:10px;overflow-y:auto;overflow-x:hidden;min-height:0;border-right:1px solid var(--border)}',
    '.v-search{width:100%;height:34px;margin-bottom:10px;padding:0 10px;border-radius:9px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:12.5px var(--font);outline:none}',
    '.v-search:focus{border-color:var(--accent)}',
    '.v-cat{display:flex;align-items:center;gap:9px;width:100%;height:34px;padding:0 9px;border-radius:9px;border:0;background:transparent;color:var(--text);font:12.5px var(--font);cursor:pointer;text-align:left}',
    '.v-cat:hover{background:var(--panel2)}',
    '.v-cat.on{background:var(--panel2);box-shadow:inset 0 0 0 1px var(--border)}',
    '.v-cat span.i{width:22px;height:22px;border-radius:6px;display:grid;place-items:center;font-size:12px;background:color-mix(in srgb,var(--accent) 18%,transparent)}',
    '.v-items{padding:10px;overflow-y:auto;overflow-x:hidden;min-height:0}',
    '.v-items h4{margin:2px 0 8px;font:11px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--dim)}',
    '.v-item{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--text);font:12.5px var(--font);cursor:pointer;text-align:left}',
    '.v-item:hover{background:var(--panel2);border-color:var(--border)}',
    '.v-item em{margin-left:auto;font-style:normal;font:11px var(--mono);color:var(--dim)}',
    '.v-item.on em{color:var(--accent)}',
    '.v-win{position:fixed;width:min(430px,calc(100vw - 40px));max-height:min(70vh,560px);display:flex;flex-direction:column;border-radius:14px;border:1px solid var(--border);background:var(--panel);box-shadow:0 26px 70px rgba(0,0,0,.55);overflow:hidden;z-index:70}',
    '.v-win-head{display:flex;align-items:center;gap:8px;height:34px;padding:0 10px;background:var(--panel2);border-bottom:1px solid var(--border);cursor:grab;user-select:none}',
    '.v-win-title{font:12px var(--font);color:var(--text)}',
    '.v-win-x{margin-left:auto;width:22px;height:22px;border-radius:6px;border:0;background:transparent;color:var(--dim);cursor:pointer;font-size:12px}',
    '.v-win-x:hover{background:var(--panel);color:var(--text)}',
    '.v-win-body{padding:12px;overflow:auto;font-size:12.5px;line-height:1.6}',
    '.v-row{display:flex;align-items:center;gap:10px;padding:5px 0;border-bottom:1px dashed color-mix(in srgb,var(--border) 70%,transparent)}',
    '.v-row:last-child{border-bottom:0}',
    '.v-row b{margin-left:auto;font-weight:500;color:var(--text);font-family:var(--mono);font-size:11.5px;text-align:right}',
    '.v-row span{color:var(--dim)}',
    '.v-pre{margin:0;padding:9px;border-radius:9px;background:var(--panel2);border:1px solid var(--border);font:11px/1.5 var(--mono);white-space:pre-wrap;word-break:break-word;max-height:46vh;overflow:auto}',
    '.v-input,.v-area{width:100%;border-radius:9px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:12px var(--font);padding:7px 9px;outline:none}',
    '.v-area{font:11.5px/1.5 var(--mono);min-height:120px;resize:vertical}',
    '.v-input:focus,.v-area:focus{border-color:var(--accent)}',
    '.v-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
    '.v-chip{padding:4px 9px;border-radius:999px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:11.5px var(--font);cursor:pointer}',
    '.v-chip.on{background:var(--accent);color:var(--accentText);border-color:transparent}',
    '.v-list{display:flex;flex-direction:column;gap:6px;margin-top:8px}',
    '.v-list button{display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:9px;border:1px solid var(--border);background:var(--panel2);color:var(--text);font:12px var(--font);cursor:pointer;text-align:left}',
    '.v-list button:hover{border-color:var(--accent)}',
    '.v-list em{margin-left:auto;font-style:normal;font:11px var(--mono);color:var(--dim)}',
    '.v-palette{position:fixed;inset:0;display:none;place-items:start center;padding-top:12vh;background:rgba(0,0,0,.45);z-index:90}',
    '.v-palette.open{display:grid}',
    '.v-palette-box{width:min(560px,92vw);border-radius:14px;border:1px solid var(--border);background:var(--panel);box-shadow:0 26px 80px rgba(0,0,0,.6);overflow:hidden}',
    '.v-palette-box input{width:100%;height:42px;padding:0 14px;border:0;border-bottom:1px solid var(--border);background:var(--panel2);color:var(--text);font:13px var(--font);outline:none}',
    '.v-palette-list{max-height:46vh;overflow:auto;padding:6px}',
    '.v-toast{position:fixed;left:50%;bottom:66px;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:var(--panel);border:1px solid var(--border);color:var(--text);font:12px var(--font);box-shadow:0 14px 40px rgba(0,0,0,.5);opacity:0;transition:opacity .18s;z-index:95;pointer-events:none}',
    '.v-toast.on{opacity:1}',
    '.v-zoom{font:11px var(--mono);color:var(--dim)}',
    'body.light{--bg:#eef1f5;--panel:#ffffff;--panel2:#f3f5f8;--border:#d6dbe2;--text:#1b1f24;--dim:#5c6672}',
    'body.cyberpunk{--bg:#12061f;--panel:#1e0f33;--panel2:#180b28;--border:#4b2a7a;--text:#f7e9ff;--dim:#b98ee6;--accent:#ff2fd0;--accentText:#1a0020}',
    'body.hacker{--bg:#020a05;--panel:#04150b;--panel2:#031009;--border:#0f6b32;--text:#7dffab;--dim:#2fbf6a;--accent:#00ff88;--accentText:#02110a}',
    'body.win11{--bg:#1b1b1b;--panel:#2a2a2a;--panel2:#242424;--border:#3d3d3d;--text:#f4f4f4;--dim:#b9b9b9;--accent:#4cc2ff;--accentText:#062634;--radius:10px}',
    'body.crt{--bg:#050805;--panel:#0a120a;--panel2:#070d07;--border:#1f3a1f;--text:#b9ffbf;--dim:#5f9e68;--accent:#7dff8a;--accentText:#04140a;--radius:4px}',
    'body.crt #v-shell{text-shadow:0 0 6px color-mix(in srgb,var(--accent) 55%,transparent)}',
    'body.noblur .v-bar,body.noblur .v-taskbar,body.noblur #v-menu{backdrop-filter:none}'
  ].join('\n');

  /* ------------------------------------------------------------------ build */

  function build(cfg) {
    var json = JSON.stringify(cfg || {}).replace(/</g, '\\u003c');
    var title = esc((cfg && cfg.title) || 'Viewer');
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8" />'
      + '<meta name="viewport" content="width=device-width, initial-scale=1" />'
      + '<title>' + title + '</title>'
      + '<style>html,body{margin:0;height:100%;background:#15181d}</style>'
      + '</head><body>'
      + '<scr' + 'ipt>window.__HSV_CFG=' + json + ';</scr' + 'ipt>'
      + '<scr' + 'ipt src="' + SELF + '"></scr' + 'ipt>'
      + '</body></html>';
  }

  function open(cfg) {
    var win = window.open('about:blank', '_blank');
    if (!win) return false;
    win.document.open();
    win.document.write(build(cfg));
    win.document.close();
    return true;
  }

  /* ------------------------------------------------------------------- boot */

  function boot(CFG) {
    if (window.__HSV_BOOTED) return;
    window.__HSV_BOOTED = true;
    var bootEl = document.getElementById('v-boot');
    if (bootEl) bootEl.remove();

    var D = CFG.data || {};
    var SID = CFG.storeId || 'none';
    var DOC = CFG.doc || '<!DOCTYPE html><html><body style="font-family:system-ui;padding:24px">No document was handed to the viewer.</body></html>';
    var FILE = CFG.file || { name: 'preview.html', size: 0, modified: '', path: 'about:blank' };
    var START = Date.now();
    var PID = 1000 + Math.floor(Math.random() * 9000);
    var LOADED = 0;

    /* The studio's wallpaper (image or GIF) carries over to the viewer. */
    if (CFG.bg) {
      document.body.style.backgroundImage = 'url("' + CFG.bg + '")';
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
    }

    var THEMES = {
      mint: { label: 'Mint', cls: '' },
      cyberpunk: { label: 'Cyberpunk', cls: 'cyberpunk' },
      hacker: { label: 'Hacker Green', cls: 'hacker' },
      win11: { label: 'Windows 11', cls: 'win11' },
      crt: { label: 'Retro CRT', cls: 'crt' },
      light: { label: 'Light', cls: 'light' }
    };

    var SET = Object.assign({
      theme: 'mint', accent: '#8ab4f8', blur: true, transparency: 6, font: 'system',
      zoom: 1, reader: false, js: true, images: true, audio: true, fps: true, ram: true
    }, get('viewer.settings', {}) || {});

    /* ---- storage ---- */
    function persist() {
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ source: 'hs-key-store', storeId: SID, tier: CFG.tier || 'guest', data: D }, '*');
        }
      } catch (e) { /* cross-origin opener */ }
    }
    function get(k, fb) { return Object.prototype.hasOwnProperty.call(D, k) ? D[k] : (fb === undefined ? null : fb); }
    function set(k, v) { D[k] = v; persist(); }
    function saveSet() { set('viewer.settings', SET); }

    /* ---- helpers ---- */
    function $(s, r) { return (r || document).querySelector(s); }
    function el(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }
    function bytes(n) {
      n = Number(n) || 0;
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
      return (n / 1048576).toFixed(2) + ' MB';
    }
    function toast(msg) {
      var t = el('div', 'v-toast', msg);
      document.body.appendChild(t);
      requestAnimationFrame(function () { t.classList.add('on'); });
      setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.remove(); }, 220); }, 1900);
    }
    function download(text, name, type) {
      var blob = new Blob([text], { type: type || 'text/plain' });
      var url = URL.createObjectURL(blob);
      var a = el('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    }
    function copy(text, label) {
      if (!navigator.clipboard) { toast('Clipboard blocked by the browser'); return; }
      navigator.clipboard.writeText(text).then(function () { toast(label + ' copied'); }, function () { toast('Clipboard blocked by the browser'); });
    }

    /* ---- styles: the shell ships its own stylesheet ---- */
    var styleEl = document.createElement('style');
    styleEl.id = 'hs-viewer-style';
    styleEl.textContent = CSS;
    (document.head || document.documentElement).appendChild(styleEl);

    /* ---- shell markup ---- */
    var shell = el('div');
    shell.id = 'v-shell';
    shell.innerHTML = ''
      + '<nav class="v-rail" id="v-rail">'
      + '  <button class="v-railbtn" id="v-rail-toggle" title="Expand the sidebar">»</button>'
      + '  <button class="v-railbtn" data-act="menu" title="Menu">☰<i>Menu</i></button>'
      + '  <button class="v-railbtn" data-act="reload" title="Reload the page">⟳<i>Reload</i></button>'
      + '  <button class="v-railbtn" data-act="js" title="Run JavaScript">⟨/⟩<i>JavaScript</i></button>'
      + '  <button class="v-railbtn" data-act="files" title="Open a file">📁<i>Files</i></button>'
      + '  <button class="v-railbtn" data-act="recent" title="Recent files">🕘<i>Recent</i></button>'
      + '  <button class="v-railbtn" data-act="notes" title="Notes">📝<i>Notes</i></button>'
      + '  <button class="v-railbtn" data-act="todo" title="To-Do">☑<i>To-Do</i></button>'
      + '  <button class="v-railbtn" data-act="calc" title="Calculator">🖩<i>Calculator</i></button>'
      + '  <button class="v-railbtn" data-act="term" title="Terminal">⌨<i>Terminal</i></button>'
      + '  <span class="v-railsplit"></span>'
      + '  <button class="v-railbtn" data-act="full" title="Fullscreen">⛶<i>Fullscreen</i></button>'
      + '  <button class="v-railbtn" data-act="studio" title="Back to the studio">↩<i>Studio</i></button>'
      + '</nav>'
      + '<div class="v-main">'
      + '<div class="v-bar">'
      + '  <div class="v-brand"><b>HTML</b> Studio <span>viewer</span></div>'
      + '  <div class="v-file" id="v-filename"></div>'
      + '  <div class="v-zoom" id="v-zoom">100%</div>'
      + '  <div class="v-grow"></div>'
      + '  <div class="v-inspect" id="v-inspect"></div>'
      + '  <div class="v-meter" id="v-meter"></div>'
      + '  <button class="v-menu-btn" id="v-menu-btn"><span class="dot"></span> Menu</button>'
      + '</div>'
      + '<div class="v-stage" id="v-stage">'
      + '  <div class="v-frame-box"><iframe id="v-frame" title="Page" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads"></iframe></div>'
      + '</div>'
      + '<div class="v-taskbar" id="v-taskbar"></div>'
      + '<div id="v-menu"></div>'
      + '<div id="v-wins"></div>'
      + '<div class="v-palette" id="v-palette"><div class="v-palette-box"><input id="v-palette-input" placeholder="Run a command…" /><div class="v-palette-list" id="v-palette-list"></div></div></div>'
      + '</div>';
    document.body.appendChild(shell);

    /* ---- left rail: collapsed until you open it ---- */
    var railEl = $('#v-rail');
    var railOpen = false;
    function setRail(open) {
      railOpen = open === undefined ? !railOpen : open;
      railEl.classList.toggle('open', railOpen);
      $('#v-rail-toggle').textContent = railOpen ? '«' : '»';
      $('#v-rail-toggle').title = railOpen ? 'Collapse the sidebar' : 'Expand the sidebar';
    }
    $('#v-rail-toggle').addEventListener('click', function () { setRail(); });
    railEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if (act === 'menu') toggleMenu();
      else if (act === 'reload') { render(); toast('Reloaded'); }
      else if (act === 'js') panel('js', 'JavaScript', paintJs);
      else if (act === 'files') fileInput.click();
      else if (act === 'recent') panel('recent', 'Recent Files', paintRecent);
      else if (act === 'notes') panel('notes', 'Notes', paintNotes);
      else if (act === 'todo') panel('todo', 'To-Do', paintTodo);
      else if (act === 'calc') panel('calc', 'Calculator', paintCalc);
      else if (act === 'term') panel('term', 'Terminal', paintTerm);
      else if (act === 'full') {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(function () { toast('Fullscreen was refused'); });
      } else if (act === 'studio') {
        if (window.opener && !window.opener.closed) { window.opener.focus(); window.close(); }
        else toast('Open the studio in another tab to go back.');
      }
    });

    var frame = $('#v-frame');
    var stage = $('#v-stage');
    var menuEl = $('#v-menu');
    var winsLayer = $('#v-wins');
    var fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = '.html,.htm,.css,.js,.json,.txt,.md';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    /* ---- theme ---- */
    function applyTheme() {
      document.body.className = (THEMES[SET.theme] || THEMES.mint).cls;
      if (!SET.blur) document.body.classList.add('noblur');
      var r = document.documentElement.style;
      r.setProperty('--accent', SET.accent);
      r.setProperty('--alpha', String((Number(SET.transparency) || 0) / 100));
      var fonts = {
        system: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
        serif: 'Georgia,"Times New Roman",serif',
        mono: 'ui-monospace,Menlo,Consolas,monospace',
        rounded: '"Trebuchet MS","Segoe UI",system-ui,sans-serif'
      };
      r.setProperty('--font', fonts[SET.font] || fonts.system);
      $('#v-filename').textContent = FILE.name;
    }

    /* ---- frame ---- */
    function fdoc() { try { return frame.contentDocument; } catch (e) { return null; } }
    function fwin() { try { return frame.contentWindow; } catch (e) { return null; } }

    function renderedDoc() {
      var doc = DOC;
      var extra = '';
      if (SET.reader) {
        extra += '<style>html,body{background:#fff!important;color:#111!important}'
          + 'body{max-width:760px;margin:0 auto;padding:32px 20px;font-family:Georgia,serif!important;line-height:1.75!important;font-size:17px}'
          + 'img,video,svg{max-width:100%!important;height:auto!important}'
          + '*{background-image:none!important;box-shadow:none!important}</style>';
      }
      if (!SET.images) extra += '<style>img,picture,video,canvas{visibility:hidden!important}</style>';
      if (!SET.audio) extra += '<style>audio,video{display:none!important}</style>';
      var css = get('viewer.css', '') || '';
      if (css.trim()) extra += '<style id="v-inject">' + css + '</style>';
      if (!SET.js) doc = doc.replace(/<script[\s\S]*?<\/script/gi, '<scr' + 'ipt type="text/plain" data-blocked="1"');
      if (!extra) return doc;
      if (/<\/head>/i.test(doc)) return doc.replace(/<\/head>/i, extra + '</head>');
      return extra + doc;
    }

    function render() {
      LOADED = 0;
      frame.srcdoc = renderedDoc();
      $('#v-zoom').textContent = Math.round(SET.zoom * 100) + '%';
    }
    frame.addEventListener('load', function () {
      LOADED = Date.now();
      applyZoom();
      if (INSPECT.on) INSPECT.attach();
    });

    function applyZoom() {
      var d = fdoc();
      if (!d || !d.body) return;
      try { d.body.style.zoom = String(SET.zoom); } catch (e) { /* ignore */ }
      $('#v-zoom').textContent = Math.round(SET.zoom * 100) + '%';
    }
    function setZoom(v) {
      SET.zoom = Math.min(3, Math.max(0.25, Math.round(v * 100) / 100));
      saveSet(); applyZoom();
    }

    /* ---- metrics ---- */
    var fps = 0, frames = 0, last = performance.now();
    function loop(t) {
      frames += 1;
      if (t - last >= 500) {
        fps = Math.round((frames * 1000) / (t - last));
        frames = 0; last = t;
        paintMeters();
      }
      requestAnimationFrame(loop);
    }
    function ramMb() {
      var m = performance.memory;
      return m ? Math.round(m.usedJSHeapSize / 1048576) : null;
    }
    function meterText() {
      var parts = [];
      if (SET.fps) parts.push('FPS ' + fps);
      if (SET.ram) parts.push('RAM ' + (ramMb() == null ? 'n/a' : ramMb() + ' MB'));
      return parts.join('   ');
    }
    function paintMeters() {
      var box = $('#v-meter');
      box.innerHTML = '';
      if (SET.fps) { var a = el('span'); a.innerHTML = 'FPS <b>' + fps + '</b>'; box.appendChild(a); }
      if (SET.ram) { var r = el('span'); r.innerHTML = 'RAM <b>' + (ramMb() == null ? 'n/a' : ramMb() + ' MB') + '</b>'; box.appendChild(r); }
      var tb = $('#v-tb-meters');
      if (tb) tb.textContent = meterText();
    }

    /* ---- windows ---- */
    var wins = {};
    function focusWin(id) {
      var w = wins[id];
      if (!w) return;
      Object.keys(wins).forEach(function (k) { wins[k].node.style.zIndex = '70'; });
      w.node.style.zIndex = '76';
    }
    function place(node) {
      var n = Object.keys(wins).length;
      node.style.left = Math.min(window.innerWidth - 440, 40 + n * 26) + 'px';
      node.style.top = Math.min(window.innerHeight - 240, 70 + n * 22) + 'px';
    }
    function drag(node, handle) {
      handle.addEventListener('pointerdown', function (e) {
        if (e.target.closest('button')) return;
        var sx = e.clientX, sy = e.clientY;
        var ox = parseFloat(node.style.left) || 0, oy = parseFloat(node.style.top) || 0;
        function move(ev) {
          node.style.left = Math.max(0, Math.min(window.innerWidth - 120, ox + ev.clientX - sx)) + 'px';
          node.style.top = Math.max(0, Math.min(window.innerHeight - 60, oy + ev.clientY - sy)) + 'px';
        }
        function up() {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        }
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
    }
    function win(id, title) {
      if (wins[id]) { focusWin(id); return wins[id].body; }
      var node = el('section', 'v-win');
      var head = el('div', 'v-win-head');
      head.appendChild(el('span', 'v-win-title', title));
      var x = el('button', 'v-win-x', '✕');
      x.title = 'Close';
      x.addEventListener('click', function () { closeWin(id); });
      head.appendChild(x);
      var body = el('div', 'v-win-body');
      node.appendChild(head);
      node.appendChild(body);
      node.addEventListener('pointerdown', function () { focusWin(id); });
      winsLayer.appendChild(node);
      wins[id] = { node: node, body: body, title: title };
      drag(node, head);
      place(node);
      focusWin(id);
      taskbarSync();
      return body;
    }
    function closeWin(id) {
      if (!wins[id]) return;
      wins[id].node.remove();
      delete wins[id];
      taskbarSync();
    }
    function openWin(id, title, build) {
      var body = win(id, title);
      body.innerHTML = '';
      build(body);
      return body;
    }

    /* ---- small panel builders ---- */
    function kv(body, rows) {
      rows.forEach(function (r) {
        var row = el('div', 'v-row');
        row.appendChild(el('span', null, r[0]));
        row.appendChild(el('b', null, r[1] == null ? '—' : String(r[1])));
        body.appendChild(row);
      });
    }
    function pre(body, text) {
      var p = el('pre', 'v-pre', text);
      body.appendChild(p);
      return p;
    }
    function chips(body, list) {
      var box = el('div', 'v-chips');
      list.forEach(function (c) {
        var b = el('button', 'v-chip' + (c.on ? ' on' : ''), c.label);
        b.addEventListener('click', function () { c.run(); openWinAgain(); });
        box.appendChild(b);
      });
      body.appendChild(box);
      return box;
    }
    var lastPanel = null;
    function openWinAgain() { if (lastPanel) openWin(lastPanel.id, lastPanel.title, lastPanel.build); }
    function panel(id, title, build) {
      lastPanel = { id: id, title: title, build: build };
      return openWin(id, title, build);
    }
    function toggleRow(body, label, hint, value, onChange) {
      var row = el('div', 'v-row');
      row.style.cursor = 'pointer';
      var left = el('span');
      left.appendChild(el('span', null, label));
      if (hint) {
        var h = el('span', null, ' · ' + hint);
        h.style.opacity = '.7';
        left.appendChild(h);
      }
      row.appendChild(left);
      row.appendChild(el('b', null, value ? 'on' : 'off'));
      row.addEventListener('click', function () { onChange(!value); });
      body.appendChild(row);
      return row;
    }
    function slider(body, label, min, max, value, onInput) {
      var wrap = el('div');
      wrap.style.margin = '10px 0';
      var head = el('div', 'v-row');
      head.appendChild(el('span', null, label));
      var out = el('b', null, String(value));
      head.appendChild(out);
      wrap.appendChild(head);
      var input = el('input');
      input.type = 'range'; input.min = String(min); input.max = String(max); input.value = String(value);
      input.style.width = '100%';
      input.addEventListener('input', function () { out.textContent = input.value; onInput(Number(input.value)); });
      wrap.appendChild(input);
      body.appendChild(wrap);
    }

    /* ---- document stats ---- */
    function stats() {
      var d = fdoc();
      var out = {
        title: FILE.name, elements: 0, images: 0, imagesLoaded: 0,
        styles: 0, scripts: 0, links: 0, cookies: 0, media: 0,
        load: LOADED ? LOADED - START : 0
      };
      if (!d) return out;
      try {
        out.title = d.title || FILE.name;
        out.elements = d.getElementsByTagName('*').length;
        var imgs = d.querySelectorAll('img');
        out.images = imgs.length;
        var loaded = 0;
        for (var i = 0; i < imgs.length; i += 1) if (imgs[i].complete && imgs[i].naturalWidth) loaded += 1;
        out.imagesLoaded = loaded;
        out.styles = d.querySelectorAll('style').length + d.querySelectorAll('link[rel="stylesheet"]').length;
        out.scripts = d.querySelectorAll('script:not([data-blocked])').length;
        out.links = d.querySelectorAll('a').length;
        out.media = d.querySelectorAll('audio,video').length;
        try { out.cookies = d.cookie ? d.cookie.split(';').filter(Boolean).length : 0; } catch (e) { out.cookies = 0; }
      } catch (e) { /* ignore */ }
      return out;
    }

    /* ---- inspector ---- */
    var INSPECT = { on: false, node: null, attach: attach, detach: detach };
    function inspectOff() {
      if (INSPECT.node) { try { INSPECT.node.style.outline = INSPECT.node.__vOutline || ''; } catch (e) { /* ignore */ } }
      INSPECT.node = null;
      $('#v-inspect').textContent = '';
    }
    function detach() {
      var d = fdoc();
      if (d) d.removeEventListener('mousemove', onMove, true);
      inspectOff();
    }
    function onMove(e) {
      var t = e.target;
      if (!t || t.nodeType !== 1) return;
      if (INSPECT.node !== t) {
        inspectOff();
        INSPECT.node = t;
        try {
          t.__vOutline = t.style.outline;
          t.style.outline = '2px solid ' + SET.accent;
        } catch (err) { /* ignore */ }
      }
      var box = t.getBoundingClientRect();
      var cls = t.className && typeof t.className === 'string' ? '.' + t.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
      $('#v-inspect').textContent = '<' + t.tagName.toLowerCase() + cls + '>  '
        + Math.round(box.width) + '×' + Math.round(box.height) + '  ·  '
        + (t.id ? '#' + t.id + '  ·  ' : '')
        + (window.getComputedStyle ? '' : '');
    }
    function attach() {
      var d = fdoc();
      if (!d) return;
      d.addEventListener('mousemove', onMove, true);
      INSPECT.on = true;
      toast('Inspector on — hover an element');
    }
    function setInspect(on) {
      if (on) { INSPECT.attach(); return; }
      INSPECT.on = false;
      detach();
    }

    /* ---- data helpers ---- */
    function recent() { return get('viewer.recent', []) || []; }
    function pushRecent(name, doc) {
      var list = recent().filter(function (r) { return r.name !== name; });
      list.unshift({ name: name, size: doc.length, time: Date.now(), doc: doc.length < 400000 ? doc : '' });
      set('viewer.recent', list.slice(0, 8));
    }
    function snapshots() { return get('viewer.snapshots', []) || []; }
    function bookmarks() { return get('viewer.bookmarks', []) || []; }

    function loadFile(text, name) {
      DOC = text;
      FILE = {
        name: name,
        size: text.length,
        modified: new Date().toLocaleString(),
        path: 'local/' + name
      };
      pushRecent(name, text);
      render();
      applyTheme();
      toast('Opened ' + name);
    }

    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () { loadFile(String(reader.result || ''), f.name); };
      reader.readAsText(f);
      fileInput.value = '';
    });

    /* ---- menu model ---- */
    var ITEMS = [];

    function item(cat, label, hint, run, state) {
      ITEMS.push({ cat: cat, label: label, hint: hint || '', run: run, state: state || null });
    }

    /* Files */
    item('files', 'Open New File', 'load an .html file here', function () { fileInput.click(); });
    item('files', 'Recent Files', 'reopen something', function () { panel('recent', 'Recent Files', paintRecent); });
    item('files', 'Reload File', 'rerun the page', function () { render(); toast('Reloaded'); });
    item('files', 'Close File', 'back to HTML Studio', function () {
      if (window.opener && !window.opener.closed) { window.opener.focus(); window.close(); }
      else toast('This tab was opened without the studio — close it with the tab bar.');
    });
    item('files', 'Save Snapshot', 'keep this page state', function () {
      var list = snapshots();
      list.unshift({ id: 'snap_' + Date.now(), name: FILE.name, time: Date.now(), doc: DOC });
      set('viewer.snapshots', list.slice(0, 10));
      toast('Snapshot saved');
    });
    item('files', 'File Information', 'name, size, path', function () { panel('fileinfo', 'File Information', paintFileInfo); });

    /* Appearance */
    item('appearance', 'Dark Mode / Light Mode', 'switch', function () {
      SET.theme = SET.theme === 'light' ? 'mint' : 'light';
      saveSet(); applyTheme(); toast(SET.theme === 'light' ? 'Light mode' : 'Dark mode');
    }, function () { return SET.theme === 'light' ? 'light' : 'dark'; });
    item('appearance', 'Custom Themes', 'cyberpunk, hacker, win11, CRT', function () { panel('themes', 'Custom Themes', paintThemes); });
    item('appearance', 'Background Blur', 'frosted panels', function () {
      SET.blur = !SET.blur; saveSet(); applyTheme();
    }, function () { return SET.blur ? 'on' : 'off'; });
    item('appearance', 'Accent Color Picker', 'highlight colour', function () { panel('accent', 'Accent Colour', paintAccent); });
    item('appearance', 'UI Transparency Slider', 'panel see-through', function () { panel('alpha', 'UI Transparency', paintAlpha); });
    item('appearance', 'Font Customizer', 'family for the shell', function () { panel('font', 'Font Customizer', paintFont); });

    /* Viewing tools */
    item('view', 'Zoom In', '', function () { setZoom(SET.zoom + 0.1); });
    item('view', 'Zoom Out', '', function () { setZoom(SET.zoom - 0.1); });
    item('view', 'Reset Zoom', '', function () { setZoom(1); });
    item('view', 'Fullscreen Toggle', 'whole screen', function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(function () { toast('Fullscreen was refused'); });
    });
    item('view', 'Reader Mode', 'plain readable page', function () {
      SET.reader = !SET.reader; saveSet(); render(); toast('Reader ' + (SET.reader ? 'on' : 'off'));
    }, function () { return SET.reader ? 'on' : 'off'; });
    item('view', 'Print Page', 'system print dialog', function () { try { fwin().print(); } catch (e) { toast('Printing was blocked'); } });

    /* Developer */
    item('dev', 'View HTML Source', '', function () { panel('source', 'HTML Source', function (b) { pre(b, DOC); }); });
    item('dev', 'Inspect Element', 'hover to identify', function () { setInspect(!INSPECT.on); }, function () { return INSPECT.on ? 'on' : 'off'; });
    item('dev', 'Open Console', 'page logs', function () { panel('console', 'Console', paintConsole); });
    item('dev', 'Run JavaScript', 'inject code into the page', function () { panel('js', 'JavaScript', paintJs); });
    item('dev', 'Show Page Errors', '', function () { panel('errors', 'Page Errors', paintErrors); });
    item('dev', 'Performance Monitor', 'fps, memory, load', function () { panel('perf', 'Performance Monitor', paintPerf); });
    item('dev', 'Network Activity', 'resources the page loaded', function () { panel('net', 'Network Activity', paintNet); });
    item('dev', 'DOM Tree Viewer', '', function () { panel('dom', 'DOM Tree', paintDom); });

    /* Information */
    item('info', 'Page Information', 'counts, memory, load time', function () { panel('info', 'Page Information', paintInfo); });

    /* Security */
    item('security', 'Security Controls', 'scripts, storage, toggles', function () { panel('security', 'Security Controls', paintSecurity); });

    /* Quick actions */
    item('quick', 'Copy Page Source', '', function () { copy(DOC, 'Source'); });
    item('quick', 'Copy Page URL', '', function () { copy(location.href, 'URL'); });
    item('quick', 'Print Page', '', function () { try { fwin().print(); } catch (e) { toast('Printing was blocked'); } });
    item('quick', 'Download Page', '', function () { download(DOC, FILE.name || 'page.html', 'text/html'); });
    item('quick', 'Export HTML', 'cleaned copy', function () {
      var d = fdoc();
      var html = d ? '<!DOCTYPE html>\n' + d.documentElement.outerHTML : DOC;
      download(html, (FILE.name || 'page').replace(/\.html?$/i, '') + '.export.html', 'text/html');
    });
    item('quick', 'Bookmark Page', '', function () {
      var list = bookmarks();
      list.unshift({ id: 'bm_' + Date.now(), name: FILE.name, time: Date.now(), doc: DOC });
      set('viewer.bookmarks', list.slice(0, 12));
      toast('Bookmarked');
    });
    item('quick', 'Bookmarks', '', function () { panel('bookmarks', 'Bookmarks', paintBookmarks); });

    /* Media */
    item('media', 'Media Controls', 'audio and video on the page', function () { panel('media', 'Media Controls', paintMedia); });

    /* System */
    item('system', 'FPS Meter', 'top bar and taskbar', function () {
      SET.fps = !SET.fps; saveSet(); paintMeters(); taskbarSync();
    }, function () { return SET.fps ? 'on' : 'off'; });
    item('system', 'RAM Meter', 'JS heap in the shell', function () {
      SET.ram = !SET.ram; saveSet(); paintMeters(); taskbarSync();
    }, function () { return SET.ram ? 'on' : 'off'; });
    item('system', 'Task Manager', 'processes and meters', function () { panel('tasks', 'Task Manager', paintTasks); });
    item('system', 'Running Pages', 'what is open', function () { panel('running', 'Running Pages', paintRunning); });
    item('system', 'Window Manager', 'panels you opened', function () { panel('windows', 'Window Manager', paintWindows); });
    item('system', 'Workspace Switcher', '', function () { toast(Object.keys(wins).length + ' panel(s) open — use the taskbar'); });

    /* Extras */
    item('extras', 'Command Palette', 'Ctrl+P', function () { palette(true); });
    item('extras', 'Custom CSS Injector', '', function () { panel('css', 'Custom CSS Injector', paintCss); });
    item('extras', 'Notes Panel', '', function () { panel('notes', 'Notes', paintNotes); });
    item('extras', 'To-Do Widget', '', function () { panel('todo', 'To-Do', paintTodo); });
    item('extras', 'Clock', '', function () { panel('clock', 'Clock', paintClock); });
    item('extras', 'Music Player', 'play a local audio file', function () { panel('music', 'Music Player', paintMusic); });
    item('extras', 'Calculator', '', function () { panel('calc', 'Calculator', paintCalc); });
    item('extras', 'Colour Picker', '', function () { panel('color', 'Colour Picker', paintColor); });
    item('extras', 'Terminal', 'run commands on the page', function () { panel('term', 'Terminal', paintTerm); });

    /* Advanced */
    item('advanced', 'Page Sandbox Rating', 'how active is this page', function () { panel('rating', 'Sandbox Rating', paintRating); });
    item('advanced', 'Live Element Inspector', 'hover any element', function () { setInspect(!INSPECT.on); }, function () { return INSPECT.on ? 'on' : 'off'; });
    item('advanced', 'Time Travel', 'restore a snapshot', function () { panel('time', 'Time Travel', paintTime); });
    item('advanced', 'Split View', 'second file side by side', function () { toggleSplit(); }, function () { return splitFrame ? 'on' : 'off'; });

    var CATS = [
      { id: 'files', label: 'Files', icon: '📁' },
      { id: 'appearance', label: 'Look', icon: '🎨' },
      { id: 'view', label: 'View', icon: '🔍' },
      { id: 'dev', label: 'Dev', icon: '🛠' },
      { id: 'info', label: 'Info', icon: '📊' },
      { id: 'security', label: 'Secure', icon: '🔒' },
      { id: 'quick', label: 'Actions', icon: '📌' },
      { id: 'media', label: 'Media', icon: '🎵' },
      { id: 'system', label: 'System', icon: '🖥' },
      { id: 'extras', label: 'Extras', icon: '⚡' },
      { id: 'advanced', label: 'Advanced', icon: '🤖' }
    ];

    var menuState = { cat: 'files', query: '', open: false };

    function buildMenu() {
      menuEl.innerHTML = '';

      var rail = el('div', 'v-rail');
      CATS.forEach(function (c) {
        var b = el('button', menuState.cat === c.id ? 'on' : '');
        b.innerHTML = '<span>' + c.icon + '</span><i>' + esc(c.label) + '</i>';
        b.title = c.label;
        b.addEventListener('click', function () { menuState.cat = c.id; menuState.query = ''; buildMenu(); });
        rail.appendChild(b);
      });
      var studio = el('button');
      studio.innerHTML = '<span>↩</span><i>Studio</i>';
      studio.title = 'Back to HTML Studio';
      studio.addEventListener('click', function () {
        if (window.opener && !window.opener.closed) { window.opener.focus(); window.close(); }
        else toast('Open the studio in another tab to go back.');
      });
      rail.appendChild(studio);
      menuEl.appendChild(rail);

      var cats = el('div', 'v-cats');
      var search = el('input', 'v-search');
      search.placeholder = 'Search all settings…';
      search.value = menuState.query;
      search.addEventListener('input', function () { menuState.query = search.value; buildList(); });
      cats.appendChild(search);

      CATS.forEach(function (c) {
        var b = el('button', 'v-cat' + (menuState.cat === c.id && !menuState.query ? ' on' : ''));
        b.innerHTML = '<span class="i">' + c.icon + '</span><span>' + esc(c.label) + '</span>';
        b.addEventListener('click', function () { menuState.cat = c.id; menuState.query = ''; buildMenu(); });
        cats.appendChild(b);
      });
      menuEl.appendChild(cats);

      var itemsBox = el('div', 'v-items');
      itemsBox.id = 'v-items';
      menuEl.appendChild(itemsBox);
      buildList();
      function buildList() {
        itemsBox.innerHTML = '';
        var q = menuState.query.trim().toLowerCase();
        var list = q
          ? ITEMS.filter(function (i) { return (i.label + ' ' + i.hint + ' ' + i.cat).toLowerCase().indexOf(q) >= 0; })
          : ITEMS.filter(function (i) { return i.cat === menuState.cat; });
        var catLabel = (CATS.filter(function (c) { return c.id === menuState.cat; })[0] || {}).label;
        itemsBox.appendChild(el('h4', null, q ? list.length + ' result(s)' : catLabel));
        if (!list.length) {
          itemsBox.appendChild(el('p', null, 'Nothing here. Try another search.'));
          return;
        }
        list.forEach(function (i) {
          var b = el('button', 'v-item' + (i.state ? ' on' : ''));
          b.appendChild(el('span', null, i.label));
          var state = i.state ? i.state() : '';
          if (state) b.appendChild(el('em', null, state));
          else if (i.hint) b.appendChild(el('em', null, i.hint));
          b.addEventListener('click', function () {
            if (!q) closeMenu();
            i.run();
            if (q) { menuState.query = ''; buildMenu(); }
          });
          itemsBox.appendChild(b);
        });
      }
    }
    function openMenu() { menuState.open = true; menuEl.classList.add('open'); buildMenu(); var s = $('.v-search', menuEl); if (s) s.focus(); }
    function closeMenu() { menuState.open = false; menuEl.classList.remove('open'); }
    function toggleMenu() { if (menuState.open) closeMenu(); else openMenu(); }

    $('#v-menu-btn').addEventListener('click', function (e) { e.stopPropagation(); toggleMenu(); });
    document.addEventListener('mousedown', function (e) {
      if (!menuState.open) return;
      if (menuEl.contains(e.target) || e.target.closest('#v-menu-btn')) return;
      closeMenu();
    });

    /* ---- panels ---- */
    function paintFileInfo(b) {
      kv(b, [
        ['File name', FILE.name],
        ['Size', bytes(FILE.size || DOC.length)],
        ['Last modified', FILE.modified || '—'],
        ['Local path', FILE.path || '—'],
        ['Key store', SID],
        ['Tier', CFG.tier || 'guest']
      ]);
    }
    function paintRecent(b) {
      var list = recent();
      if (!list.length) { b.appendChild(el('p', null, 'Nothing opened yet.')); return; }
      var box = el('div', 'v-list');
      list.forEach(function (r) {
        var btn = el('button');
        btn.appendChild(el('span', null, r.name));
        btn.appendChild(el('em', null, bytes(r.size) + ' · ' + new Date(r.time).toLocaleDateString()));
        btn.addEventListener('click', function () {
          if (!r.doc) { toast('The source was too large to keep — open the file again'); return; }
          loadFile(r.doc, r.name);
          closeWin('recent');
        });
        box.appendChild(btn);
      });
      b.appendChild(box);
    }
    function paintThemes(b) {
      var box = el('div', 'v-chips');
      Object.keys(THEMES).forEach(function (id) {
        var btn = el('button', 'v-chip' + (SET.theme === id ? ' on' : ''), THEMES[id].label);
        btn.addEventListener('click', function () {
          SET.theme = id; saveSet(); applyTheme();
          openWin('themes', 'Custom Themes', paintThemes);
        });
        box.appendChild(btn);
      });
      b.appendChild(box);
      b.appendChild(el('p', null, 'Themes restyle the viewer shell only — your page keeps its own CSS.'));
    }
    function paintAccent(b) {
      var input = el('input');
      input.type = 'color';
      input.value = SET.accent;
      input.style.width = '100%';
      input.style.height = '42px';
      input.style.border = '0';
      input.style.background = 'transparent';
      input.addEventListener('input', function () { SET.accent = input.value; saveSet(); applyTheme(); });
      b.appendChild(input);
      var swatches = el('div', 'v-chips');
      ['#8ab4f8', '#ff2fd0', '#00ff88', '#ffd166', '#ff7b72', '#a78bfa', '#4cc2ff'].forEach(function (c) {
        var s = el('button', 'v-chip');
        s.style.background = c;
        s.style.width = '26px';
        s.style.height = '26px';
        s.textContent = '';
        s.addEventListener('click', function () { SET.accent = c; saveSet(); applyTheme(); openWin('accent', 'Accent Colour', paintAccent); });
        swatches.appendChild(s);
      });
      b.appendChild(swatches);
    }
    function paintAlpha(b) {
      slider(b, 'Panel transparency', 0, 60, SET.transparency, function (v) { SET.transparency = v; saveSet(); applyTheme(); });
    }
    function paintFont(b) {
      var box = el('div', 'v-chips');
      [['system', 'System'], ['serif', 'Serif'], ['mono', 'Monospace'], ['rounded', 'Rounded']].forEach(function (f) {
        var btn = el('button', 'v-chip' + (SET.font === f[0] ? ' on' : ''), f[1]);
        btn.addEventListener('click', function () { SET.font = f[0]; saveSet(); applyTheme(); openWin('font', 'Font Customizer', paintFont); });
        box.appendChild(btn);
      });
      b.appendChild(box);
    }
    function paintConsole(b) {
      if (!LOGS.length) { b.appendChild(el('p', null, 'No page output yet. console.log from the page lands here.')); return; }
      pre(b, LOGS.slice(-120).join('\n'));
    }
    function paintErrors(b) {
      if (!ERRORS.length) { b.appendChild(el('p', null, 'No errors captured.')); return; }
      pre(b, ERRORS.slice(-60).join('\n'));
    }
    function paintPerf(b) {
      kv(b, [
        ['Frame rate', fps + ' fps'],
        ['JS heap', ramMb() == null ? 'n/a' : ramMb() + ' MB'],
        ['Page load', (LOADED ? LOADED - START : 0) + ' ms'],
        ['Elements', stats().elements],
        ['Uptime', Math.round((Date.now() - START) / 1000) + ' s']
      ]);
    }
    function paintNet(b) {
      var list = [];
      try {
        var w = fwin();
        list = w.performance.getEntriesByType('resource').map(function (r) {
          return r.name.split('/').pop() + '  ·  ' + Math.round(r.duration) + ' ms';
        });
      } catch (e) { /* ignore */ }
      if (!list.length) { b.appendChild(el('p', null, 'This page loaded no external resources (everything is inline).')); return; }
      pre(b, list.join('\n'));
    }
    function paintDom(b) {
      var d = fdoc();
      if (!d) { b.appendChild(el('p', null, 'Page is not ready.')); return; }
      function walk(node, depth) {
        if (depth > 5 || !node || node.nodeType !== 1) return '';
        var line = new Array(depth + 1).join('  ') + '<' + node.tagName.toLowerCase()
          + (node.id ? '#' + node.id : '')
          + (node.className && typeof node.className === 'string' && node.className.trim() ? '.' + node.className.trim().split(/\s+/).join('.') : '')
          + '>';
        var kids = '';
        for (var i = 0; i < node.children.length && i < 12; i += 1) kids += walk(node.children[i], depth + 1);
        return line + '\n' + kids;
      }
      pre(b, walk(d.body, 0) || 'No body.');
    }
    function paintInfo(b) {
      var s = stats();
      kv(b, [
        ['Page title', s.title],
        ['Elements', s.elements],
        ['Images loaded', s.imagesLoaded + ' / ' + s.images],
        ['CSS files loaded', s.styles],
        ['JavaScript files loaded', s.scripts],
        ['Memory estimate', ramMb() == null ? 'n/a' : ramMb() + ' MB'],
        ['Page load time', s.load + ' ms'],
        ['Cookies detected', s.cookies]
      ]);
    }
    function paintSecurity(b) {
      var s = stats();
      kv(b, [
        ['Scripts running', s.scripts],
        ['Local storage (this key)', Object.keys(get('ls:' + FILE.name, {}) || {}).length + ' entries'],
        ['Cookies detected', s.cookies]
      ]);
      toggleRow(b, 'JavaScript', 'reloads the page', SET.js, function (v) { SET.js = v; saveSet(); render(); openWin('security', 'Security Controls', paintSecurity); });
      toggleRow(b, 'Images', 'reloads the page', SET.images, function (v) { SET.images = v; saveSet(); render(); openWin('security', 'Security Controls', paintSecurity); });
      toggleRow(b, 'Audio', 'reloads the page', SET.audio, function (v) { SET.audio = v; saveSet(); render(); openWin('security', 'Security Controls', paintSecurity); });
    }
    function paintBookmarks(b) {
      var list = bookmarks();
      if (!list.length) { b.appendChild(el('p', null, 'No bookmarks yet.')); return; }
      var box = el('div', 'v-list');
      list.forEach(function (r) {
        var btn = el('button');
        btn.appendChild(el('span', null, r.name));
        btn.appendChild(el('em', null, new Date(r.time).toLocaleString()));
        btn.addEventListener('click', function () { loadFile(r.doc, r.name); closeWin('bookmarks'); });
        box.appendChild(btn);
      });
      b.appendChild(box);
    }
    function mediaEls() {
      var d = fdoc();
      return d ? Array.prototype.slice.call(d.querySelectorAll('audio,video')) : [];
    }
    function paintMedia(b) {
      var els = mediaEls();
      if (!els.length) { b.appendChild(el('p', null, 'This page has no audio or video.')); return; }
      var m = els[0];
      var row = el('div', 'v-chips');
      function add(label, fn) {
        var btn = el('button', 'v-chip', label);
        btn.addEventListener('click', fn);
        row.appendChild(btn);
      }
      add('Play / Pause', function () { if (m.paused) m.play(); else m.pause(); });
      add('Mute', function () { m.muted = !m.muted; toast(m.muted ? 'Muted' : 'Sound on'); });
      add('Picture-in-Picture', function () {
        if (m.requestPictureInPicture) m.requestPictureInPicture().catch(function () { toast('Picture-in-Picture refused'); });
        else toast('This page has no video for Picture-in-Picture');
      });
      b.appendChild(row);
      slider(b, 'Volume', 0, 100, Math.round(m.volume * 100), function (v) { m.volume = v / 100; });
      var speed = el('select', 'v-input');
      [0.5, 0.75, 1, 1.25, 1.5, 2].forEach(function (r) {
        var o = el('option', null, r + '×');
        o.value = String(r);
        if (r === m.playbackRate) o.selected = true;
        speed.appendChild(o);
      });
      speed.addEventListener('change', function () { m.playbackRate = Number(speed.value); });
      b.appendChild(speed);
    }
    function paintTasks(b) {
      kv(b, [
        ['Process ID', PID],
        ['Frame rate', fps + ' fps'],
        ['RAM usage', ramMb() == null ? 'n/a' : ramMb() + ' MB'],
        ['CPU (main thread)', Math.min(100, Math.round((fps ? Math.max(0, 60 - fps) : 0) * 100 / 60)) + ' %'],
        ['Open panels', Object.keys(wins).length],
        ['Uptime', Math.round((Date.now() - START) / 1000) + ' s'],
        ['Key store', SID]
      ]);
      b.appendChild(el('p', null, 'CPU is the share of frames the main thread missed — a rough load figure.'));
    }
    function paintRunning(b) {
      var s = stats();
      kv(b, [['Active page', FILE.name], ['Elements', s.elements], ['Panels open', Object.keys(wins).length], ['Key', CFG.tier || 'guest']]);
      var box = el('div', 'v-list');
      var cur = el('button');
      cur.appendChild(el('span', null, FILE.name + ' (this tab)'));
      cur.appendChild(el('em', null, 'running'));
      box.appendChild(cur);
      recent().slice(0, 6).forEach(function (r) {
        var btn = el('button');
        btn.appendChild(el('span', null, r.name));
        btn.appendChild(el('em', null, 'recent'));
        btn.addEventListener('click', function () { if (r.doc) { loadFile(r.doc, r.name); closeWin('running'); } });
        box.appendChild(btn);
      });
      b.appendChild(box);
    }
    function paintWindows(b) {
      var ids = Object.keys(wins);
      if (!ids.length) { b.appendChild(el('p', null, 'No panels are open.')); return; }
      var box = el('div', 'v-list');
      ids.forEach(function (id) {
        var btn = el('button');
        btn.appendChild(el('span', null, wins[id].title));
        var x = el('em', null, 'close');
        x.style.cursor = 'pointer';
        x.addEventListener('click', function (e) { e.stopPropagation(); closeWin(id); openWin('windows', 'Window Manager', paintWindows); });
        btn.appendChild(x);
        btn.addEventListener('click', function () { focusWin(id); });
        box.appendChild(btn);
      });
      b.appendChild(box);
    }
    function paintCss(b) {
      var area = el('textarea', 'v-area');
      area.value = get('viewer.css', '') || '';
      b.appendChild(area);
      var row = el('div', 'v-chips');
      var apply = el('button', 'v-chip on', 'Apply & reload');
      apply.addEventListener('click', function () { set('viewer.css', area.value); render(); toast('CSS injected'); });
      var clear = el('button', 'v-chip', 'Clear');
      clear.addEventListener('click', function () { area.value = ''; set('viewer.css', ''); render(); });
      row.appendChild(apply);
      row.appendChild(clear);
      b.appendChild(row);
    }
    function paintNotes(b) {
      var area = el('textarea', 'v-area');
      area.placeholder = 'Notes for this key…';
      area.value = get('viewer.notes', '') || '';
      area.addEventListener('input', function () { set('viewer.notes', area.value); });
      b.appendChild(area);
      b.appendChild(el('p', null, 'Saved to this key\'s storage as you type.'));
    }
    function paintTodo(b) {
      var list = get('viewer.todos', []) || [];
      var input = el('input', 'v-input');
      input.placeholder = 'Add a task and press Enter';
      function repaint() {
        var old = b.querySelector('.v-list');
        if (old) old.remove();
        var box = el('div', 'v-list');
        list.forEach(function (t, i) {
          var btn = el('button');
          var mark = el('span', null, t.done ? '☑' : '☐');
          mark.style.color = t.done ? SET.accent : 'var(--dim)';
          btn.appendChild(mark);
          var label = el('span', null, t.text);
          if (t.done) label.style.opacity = '.55';
          btn.appendChild(label);
          btn.addEventListener('click', function () {
            list[i].done = !list[i].done;
            set('viewer.todos', list);
            repaint();
          });
          var del = el('em', null, '✕');
          del.addEventListener('click', function (e) {
            e.stopPropagation();
            list.splice(i, 1);
            set('viewer.todos', list);
            repaint();
          });
          btn.appendChild(del);
          box.appendChild(btn);
        });
        b.appendChild(box);
      }
      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !input.value.trim()) return;
        list.push({ text: input.value.trim(), done: false });
        set('viewer.todos', list);
        input.value = '';
        repaint();
      });
      b.appendChild(input);
      repaint();
    }
    function paintClock(b) {
      var big = el('div', null, '');
      big.style.cssText = 'font:34px/1.2 var(--mono);color:var(--accent);text-align:center;padding:8px 0';
      var date = el('div', null, '');
      date.style.cssText = 'text-align:center;color:var(--dim)';
      b.appendChild(big);
      b.appendChild(date);
      function tick() {
        var now = new Date();
        big.textContent = now.toLocaleTimeString();
        date.textContent = now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      }
      tick();
      setInterval(tick, 1000);
    }
    function paintMusic(b) {
      var audio = el('audio');
      audio.controls = true;
      audio.style.width = '100%';
      b.appendChild(audio);
      var pick = el('button', 'v-btn primary', 'Choose an audio file');
      pick.style.marginTop = '10px';
      var file = el('input');
      file.type = 'file';
      file.accept = 'audio/*';
      file.style.display = 'none';
      file.addEventListener('change', function () {
        var f = file.files && file.files[0];
        if (!f) return;
        audio.src = URL.createObjectURL(f);
        audio.play().catch(function () { /* autoplay refused */ });
      });
      pick.addEventListener('click', function () { file.click(); });
      b.appendChild(pick);
      b.appendChild(file);
    }
    function paintCalc(b) {
      var out = el('input', 'v-input');
      out.readOnly = true;
      out.style.textAlign = 'right';
      out.style.font = '16px var(--mono)';
      out.style.marginBottom = '8px';
      b.appendChild(out);
      var grid = el('div');
      grid.style.display = 'grid';
      grid.style.gridTemplateColumns = 'repeat(4, 1fr)';
      grid.style.gap = '6px';
      ['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '=', '+'].forEach(function (k) {
        var btn = el('button', 'v-btn', k);
        btn.style.height = '36px';
        btn.addEventListener('click', function () {
          if (k === '=') {
            try { out.value = String(Function('"use strict";return (' + out.value.replace(/[^0-9+\-*/.() ]/g, '') + ')')()); }
            catch (e) { out.value = 'Error'; }
            return;
          }
          out.value += k;
        });
        grid.appendChild(btn);
      });
      b.appendChild(grid);
      var clr = el('button', 'v-btn', 'Clear');
      clr.style.marginTop = '8px';
      clr.addEventListener('click', function () { out.value = ''; });
      b.appendChild(clr);
    }
    function paintColor(b) {
      var input = el('input');
      input.type = 'color';
      input.value = SET.accent;
      input.style.width = '100%';
      input.style.height = '56px';
      input.style.border = '0';
      input.style.background = 'transparent';
      b.appendChild(input);
      var hex = el('input', 'v-input');
      hex.readOnly = true;
      hex.value = SET.accent;
      hex.style.marginTop = '8px';
      b.appendChild(hex);
      input.addEventListener('input', function () { hex.value = input.value; });
      var copyBtn = el('button', 'v-chip', 'Copy hex');
      copyBtn.style.marginTop = '8px';
      copyBtn.addEventListener('click', function () { copy(hex.value, 'Colour'); });
      b.appendChild(copyBtn);
    }
    /* JavaScript injected here runs inside the page's own sandboxed frame and is
       saved to this key, never executed outside the viewer. */
    function paintJs(b) {
      b.appendChild(el('p', null, 'Runs inside this page\'s own frame — nothing executes on your computer outside the viewer.'));
      var area = el('textarea', 'v-area');
      area.value = get('viewer.js', '') || '';
      area.placeholder = 'document.body.style.background = "#0d1117";';
      b.appendChild(area);
      var row = el('div', 'v-chips');
      var run = el('button', 'v-chip on', 'Run in page');
      run.addEventListener('click', function () {
        var code = area.value;
        set('viewer.js', code);
        var d = fdoc();
        if (!d) { toast('The page is not ready yet'); return; }
        var s = d.createElement('script');
        s.textContent = code;
        (d.body || d.documentElement).appendChild(s);
        toast('JavaScript ran in the page');
      });
      var clear = el('button', 'v-chip', 'Clear');
      clear.addEventListener('click', function () { area.value = ''; set('viewer.js', ''); });
      row.appendChild(run);
      row.appendChild(clear);
      b.appendChild(row);
      var last = el('pre', 'v-pre', get('viewer.js', '') || '(nothing saved for this key yet)');
      last.style.marginTop = '10px';
      b.appendChild(last);
    }
    function paintTerm(b) {
      var out = el('pre', 'v-pre', 'Viewer terminal — type help.');
      var input = el('input', 'v-input');
      input.placeholder = 'help';
      input.style.marginTop = '8px';
      function say(line) { out.textContent += '\n' + line; out.scrollTop = out.scrollHeight; }
      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !input.value.trim()) return;
        var raw = input.value.trim();
        input.value = '';
        say('› ' + raw);
        var word = raw.split(/\s+/)[0];
        var rest = raw.slice(word.length).trim();
        if (word === 'help') say('title · elements · css <file> · click <selector> · js <code> · clear');
        else if (word === 'title') say(stats().title);
        else if (word === 'elements') say(String(stats().elements) + ' elements');
        else if (word === 'css') { set('viewer.css', rest); render(); say('CSS applied.'); }
        else if (word === 'click') {
          var d = fdoc();
          var n = d && d.querySelector(rest);
          if (n) { n.click(); say('Clicked ' + rest); } else say('Nothing matches ' + rest);
        } else if (word === 'js') {
          try { fwin().postMessage({ source: 'hs-eval', code: rest }, '*'); say('Sent to the page.'); }
          catch (err) { say('Failed: ' + err.message); }
        } else if (word === 'clear') { out.textContent = 'Viewer terminal — type help.'; }
        else say('Unknown command. Type help.');
      });
      b.appendChild(out);
      b.appendChild(input);
    }
    function paintRating(b) {
      var s = stats();
      var level = s.scripts === 0 ? 'Safe' : (s.scripts <= 2 && !ERRORS.length) ? 'Contains scripts' : 'High activity';
      var color = s.scripts === 0 ? '#00ff88' : (s.scripts <= 2 && !ERRORS.length) ? '#ffd166' : '#ff7b72';
      var badge = el('div', null, level);
      badge.style.cssText = 'display:inline-block;padding:5px 12px;border-radius:999px;font:12px var(--font);margin-bottom:10px;background:' + color + '22;color:' + color + ';border:1px solid ' + color + '55';
      b.appendChild(badge);
      var res = 0;
      try { res = fwin().performance.getEntriesByType('resource').length; } catch (e) { res = 0; }
      kv(b, [
        ['Scripts', s.scripts],
        ['Page errors', ERRORS.length],
        ['Network resources', res],
        ['Inline styles', s.styles]
      ]);
    }
    function paintTime(b) {
      var list = snapshots();
      if (!list.length) { b.appendChild(el('p', null, 'No snapshots yet. Use Files → Save Snapshot.')); return; }
      var box = el('div', 'v-list');
      list.forEach(function (snap) {
        var btn = el('button');
        btn.appendChild(el('span', null, snap.name));
        btn.appendChild(el('em', null, new Date(snap.time).toLocaleString()));
        btn.addEventListener('click', function () {
          DOC = snap.doc;
          render();
          toast('Restored snapshot');
        });
        box.appendChild(btn);
      });
      b.appendChild(box);
    }

    /* ---- split view ---- */
    var splitFrame = null;
    function toggleSplit() {
      if (splitFrame) {
        splitFrame.parentNode.remove();
        splitFrame = null;
        toast('Split view closed');
        return;
      }
      var box = el('div', 'v-frame-box');
      var f = el('iframe');
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-modals');
      f.title = 'Second page';
      f.srcdoc = '<!DOCTYPE html><html><body style="font-family:system-ui;padding:24px;color:#444"><h3>Split view</h3><p>Open a file with Files → Open New File, or restore a snapshot, then it appears here.</p></body></html>';
      box.appendChild(f);
      stage.appendChild(box);
      splitFrame = f;
      toast('Split view open — load a second file');
      var picker = el('input');
      picker.type = 'file';
      picker.accept = '.html,.htm';
      picker.addEventListener('change', function () {
        var file = picker.files && picker.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () { f.srcdoc = String(reader.result || ''); };
        reader.readAsText(file);
      });
      picker.click();
    }

    /* ---- command palette ---- */
    var palEl = $('#v-palette');
    var palInput = $('#v-palette-input');
    var palList = $('#v-palette-list');
    function palette(show) {
      palEl.classList.toggle('open', show);
      if (!show) return;
      palInput.value = '';
      paintPalette('');
      palInput.focus();
    }
    function paintPalette(q) {
      palList.innerHTML = '';
      var query = q.trim().toLowerCase();
      ITEMS.filter(function (i) { return !query || (i.label + ' ' + i.cat).toLowerCase().indexOf(query) >= 0; })
        .slice(0, 40)
        .forEach(function (i) {
          var b = el('button', 'v-item');
          b.appendChild(el('span', null, i.label));
          b.appendChild(el('em', null, i.cat));
          b.addEventListener('click', function () { palette(false); i.run(); });
          palList.appendChild(b);
        });
    }
    palInput.addEventListener('input', function () { paintPalette(palInput.value); });
    palEl.addEventListener('mousedown', function (e) { if (e.target === palEl) palette(false); });

    /* ---- taskbar ---- */
    var clockEl = el('span', 'v-clock', '');
    function taskbarSync() {
      var bar = $('#v-taskbar');
      bar.innerHTML = '';
      var start = el('button', 'v-task start', '☰ Start');
      start.addEventListener('click', toggleMenu);
      bar.appendChild(start);
      bar.appendChild(el('span', 'v-sep'));
      Object.keys(wins).forEach(function (id) {
        var t = el('button', 'v-task', wins[id].title);
        t.title = wins[id].title;
        t.addEventListener('click', function () { focusWin(id); });
        bar.appendChild(t);
      });
      if (!Object.keys(wins).length) {
        ['Notes', 'To-Do', 'Calculator'].forEach(function (label) {
          var t = el('button', 'v-task', label);
          t.style.opacity = '.65';
          t.addEventListener('click', function () {
            if (label === 'Notes') panel('notes', 'Notes', paintNotes);
            if (label === 'To-Do') panel('todo', 'To-Do', paintTodo);
            if (label === 'Calculator') panel('calc', 'Calculator', paintCalc);
          });
          bar.appendChild(t);
        });
      }
      var grow = el('span', 'v-grow');
      bar.appendChild(grow);
      var m = el('span', 'v-clock');
      m.id = 'v-tb-meters';
      m.textContent = meterText();
      bar.appendChild(m);
      bar.appendChild(el('span', 'v-sep'));
      clockEl.textContent = new Date().toLocaleTimeString();
      bar.appendChild(clockEl);
    }
    setInterval(function () { clockEl.textContent = new Date().toLocaleTimeString(); }, 1000);

    /* ---- page messages ---- */
    var LOGS = [];
    var ERRORS = [];
    window.addEventListener('message', function (e) {
      var d = e.data || {};
      /* The page inside the frame saved something — keep it in the key store. */
      if (d.source === 'hs-key-entry' && d.key) { D[d.key] = d.value; persist(); return; }
      if (d.source === 'hs-key-remove' && d.key) { delete D[d.key]; persist(); return; }
      if (d.source === 'hs-key-clear') { D = {}; persist(); return; }
      if (d.source !== 'hs-preview') return;
      var line = (d.args || []).join(' ');
      if (d.level === 'error') ERRORS.push(new Date().toLocaleTimeString() + '  ' + line);
      else LOGS.push(new Date().toLocaleTimeString() + '  ' + d.level + '  ' + line);
      if (LOGS.length > 400) LOGS.shift();
      if (ERRORS.length > 200) ERRORS.shift();
      if (wins.console) openWin('console', 'Console', paintConsole);
      if (wins.errors) openWin('errors', 'Page Errors', paintErrors);
    });

    /* ---- keyboard ---- */
    window.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); palette(true); return; }
      if (e.key === 'Escape') {
        if (palEl.classList.contains('open')) { palette(false); return; }
        if (menuState.open) { closeMenu(); return; }
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) { e.preventDefault(); setZoom(SET.zoom + 0.1); }
      if ((e.ctrlKey || e.metaKey) && e.key === '-') { e.preventDefault(); setZoom(SET.zoom - 0.1); }
      if ((e.ctrlKey || e.metaKey) && e.key === '0') { e.preventDefault(); setZoom(1); }
    });

    /* ---- boot ---- */
    applyTheme();
    render();
    taskbarSync();
    paintMeters();
    requestAnimationFrame(loop);
    setInterval(function () { if (wins.perf) openWin('perf', 'Performance Monitor', paintPerf); if (wins.tasks) openWin('tasks', 'Task Manager', paintTasks); }, 1200);
  }

  window.HSViewer = { build: build, open: open, boot: boot };
  if (window.__HSV_CFG && !window.__HSV_BOOTED) {
    try {
      boot(window.__HSV_CFG);
    } catch (err) {
      /* A half-built shell used to leave a blank tab; show what happened instead. */
      var note = document.getElementById('v-boot-note');
      if (note) note.textContent = 'The viewer failed to start: ' + (err && err.message ? err.message : err);
      else document.body.textContent = 'The viewer failed to start: ' + (err && err.message ? err.message : err);
    }
  }
})();
