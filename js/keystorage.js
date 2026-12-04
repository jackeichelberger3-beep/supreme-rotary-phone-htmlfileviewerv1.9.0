/* HTML Studio standalone — per-key storage linked to each access key.
   Mirrors src/lib/studio/keyStorage.js. Loaded after core.js (needs HS) and
   keys.js (needs window.HS_KEYS). */
window.HSKV = (function () {
  var PREFIX = 'hs_keystore_';

  function hashStr(s) {
    var h = 5381, str = String(s || ''), i;
    for (i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function id(k) {
    if (!k) return null;
    var label = String(k.label || k.tier || 'key').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);
    return (k.tier || 'key') + '_' + label + '_' + hashStr(k.key);
  }

  function read(k) {
    if (!k) return { storeId: null, label: '', tier: '', username: '', entries: {}, updated: 0 };
    var storeId = id(k);
    var raw = window.HS.readLS(PREFIX + storeId, null);
    return { storeId: storeId, label: k.label || '', tier: k.tier || '', username: k.username || '', entries: (raw && raw.entries) || {}, scriptName: (raw && raw.scriptName) || '', updated: (raw && raw.updated) || 0 };
  }

  function write(k, entries) {
    if (!k) return null;
    var storeId = id(k);
    var current = read(k);
    var next = { storeId: storeId, label: k.label || '', tier: k.tier || '', username: k.username || '', entries: entries || {}, scriptName: current.scriptName || '', updated: Date.now() };
    window.HS.writeLS(PREFIX + storeId, next);
    return next;
  }

  function stats(store) {
    var entries = (store && store.entries) || {};
    var bytes = 0;
    try { bytes = new Blob([JSON.stringify(entries)]).size; } catch (e) { bytes = JSON.stringify(entries).length; }
    return { entries: Object.keys(entries).length, bytes: bytes };
  }

  function fmt(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }

  function allKeys() { return window.HS_KEYS || []; }

  function entryText(v) { return (typeof v === 'object' && v !== null) ? JSON.stringify(v) : String(v); }

  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }

  /* Default script name: the key's own name (username, else label) plus its
     tier — so a file in the repo obviously belongs to that key. "store rename"
     overrides it; the store id never changes, so the link always stays intact. */
  function keyFileName(k) {
    if (!k) return 'unassigned';
    return slug((k.username || k.label || k.tier) + '-' + (k.tier || 'key')) || 'storage';
  }

  function scriptName(k, store) {
    store = store || read(k);
    var custom = (store && store.scriptName) || '';
    return slug(custom) || keyFileName(k) || 'storage';
  }

  function setScriptName(k, name) {
    var s = read(k);
    var next = {
      storeId: id(k), label: s.label, tier: s.tier, username: s.username,
      entries: s.entries || {}, scriptName: String(name || '').trim(), updated: Date.now()
    };
    window.HS.writeLS(PREFIX + id(k), next);
    return next;
  }

  /* The script holds this key's data and writes it into the browser storage
     bound to the key, so the same key on another device gets the same storage. */
  function scriptText(k, store) {
    store = store || read(k);
    var name = scriptName(k, store);
    var data = (store && store.entries) || {};
    var record = {
      scriptName: name, storeId: id(k), tier: (k && k.tier) || 'guest',
      label: (k && k.label) || '', username: (k && k.username) || '', data: data
    };
    return '/* HTML Studio — key storage script\n'
      + ' * Script:   ' + name + '\n'
      + ' * Key:      ' + ((k && k.label) || 'unassigned') + ' (' + ((k && k.tier) || 'guest') + ')\n'
      + ' * Username: ' + ((k && k.username) || '(none)') + '\n'
      + ' * Store id: ' + id(k) + '\n'
      + ' * Bound to the key above — this store only ever holds that key\'s data.\n'
      + ' * Commit as js/hs-storage-' + name + '.js and load it before app.js: it\n'
      + ' * restores the data into this key\'s browser storage on any device.\n'
      + ' */\n'
      + '(function () {\n'
      + '  var RECORD = ' + JSON.stringify(record, null, 2) + ';\n'
      + '  window.HS_KEY_STORAGE = RECORD;\n'
      + '  try {\n'
      + '    var payload = { storeId: RECORD.storeId, label: RECORD.label, tier: RECORD.tier, username: RECORD.username, scriptName: RECORD.scriptName, entries: RECORD.data || {}, updated: Date.now() };\n'
      + '    [\'hs_key_store_v1_\', \'hs_keystore_\'].forEach(function (prefix) {\n'
      + '      var raw = null;\n'
      + '      try { raw = JSON.parse(localStorage.getItem(prefix + RECORD.storeId) || \'null\'); } catch (e) { raw = null; }\n'
      + '      var merged = Object.assign({}, (raw && raw.entries) || {}, RECORD.data || {});\n'
      + '      localStorage.setItem(prefix + RECORD.storeId, JSON.stringify(Object.assign({}, payload, { entries: merged })));\n'
      + '    });\n'
      + '  } catch (e) { /* storage blocked — the record is still on window.HS_KEY_STORAGE */ }\n'
      + '})();\n';
  }

  function bundleText() {
    return JSON.stringify({
      app: 'HTML Studio', kind: 'key-storages', version: 1, exported: new Date().toISOString(),
      stores: allKeys().map(function (k) {
        var s = read(k);
        return { storeId: id(k), scriptName: scriptName(k, s), tier: k.tier, label: k.label, username: k.username || '', entries: s.entries };
      })
    }, null, 2);
  }

  function importBundle(text) {
    var parsed = JSON.parse(text);
    var list = Array.isArray(parsed) ? parsed : parsed && parsed.stores;
    if (!Array.isArray(list)) throw new Error('That file is not an HTML Studio key-storage bundle.');
    var restored = 0;
    list.forEach(function (item) {
      var match = null;
      allKeys().forEach(function (k) {
        if (match) return;
        if (item.storeId === id(k)) match = k;
        else if (item.tier === k.tier && (item.username || '') === (k.username || '')) match = k;
      });
      if (!match) return;
      write(match, item.entries || {});
      if (item.scriptName) setScriptName(match, item.scriptName);
      restored += 1;
    });
    return restored;
  }

  function pickImport(cb) {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', function () {
      if (!input.files[0]) return;
      window.HS.readFileText(input.files[0]).then(function (text) {
        try { cb(importBundle(text)); } catch (e) { cb(0); }
      });
    });
    input.click();
  }

  /* Injects window.HSStorage into the preview, bound to one key's store, and
     routes the page's own localStorage into that same store — one bucket per
     file, so each key keeps its own data and it can be exported per key. */
  function shim(keyRecord, tier, page) {
    var store = read(keyRecord);
    var sid = store.storeId || 'none';
    var pageName = page || 'page';
    return '<script>(function(){var S=' + JSON.stringify(sid) + ',T=' + JSON.stringify(tier || 'guest') + ',P=' + JSON.stringify(pageName) + ',PK="ls:"+P,d=' + JSON.stringify(store.entries || {}) + ';'
      + 'var NAT=null;try{NAT=window.localStorage;}catch(e){}'
      + 'function post(m){try{parent.postMessage(m,"*");}catch(e){}}'
      + 'function mir(){try{if(NAT)NAT.setItem("hs_kv_"+S,JSON.stringify(d));}catch(e){}}'
      + 'function b(){try{return new Blob([JSON.stringify(d)]).size;}catch(e){return JSON.stringify(d).length;}}'
      + 'function setE(k,v){d[k]=v;mir();post({source:"hs-key-entry",storeId:S,tier:T,key:k,value:v});}'
      + 'function remE(k){delete d[k];mir();post({source:"hs-key-remove",storeId:S,tier:T,key:k});}'
      + 'function clr(){d={};mir();post({source:"hs-key-clear",storeId:S,tier:T});}'
      + 'function buck(){if(!d[PK]||typeof d[PK]!=="object")d[PK]={};return d[PK];}'
      + 'var LS={getItem:function(k){var x=buck();return Object.prototype.hasOwnProperty.call(x,k)?String(x[k]):null;},setItem:function(k,v){buck()[k]=String(v);setE(PK,buck());},removeItem:function(k){delete buck()[k];setE(PK,buck());},clear:function(){d[PK]={};setE(PK,{});},key:function(i){return Object.keys(buck())[i]||null;}};'
      + 'Object.defineProperty(LS,"length",{get:function(){return Object.keys(buck()).length;}});'
      + 'var mem={},SS={getItem:function(k){return Object.prototype.hasOwnProperty.call(mem,k)?mem[k]:null;},setItem:function(k,v){mem[k]=String(v);},removeItem:function(k){delete mem[k];},clear:function(){mem={};},key:function(i){return Object.keys(mem)[i]||null;}};'
      + 'Object.defineProperty(SS,"length",{get:function(){return Object.keys(mem).length;}});'
      + 'function swap(n,i){try{Object.defineProperty(window,n,{configurable:true,get:function(){return i;}});}catch(e){}}'
      + 'swap("localStorage",LS);swap("sessionStorage",SS);'
      + 'window.HSStorage={storeId:S,tier:T,page:P,get:function(k,fb){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:(fb===undefined?null:fb);},set:function(k,v){setE(k,v);return v;},remove:function(k){remE(k);},clear:function(){clr();},keys:function(){return Object.keys(d);},all:function(){return JSON.parse(JSON.stringify(d));},info:function(){return{storeId:S,tier:T,page:P,entries:Object.keys(d).length,bytes:b()};}};'
      + 'window.addEventListener("message",function(e){var m=e.data||{};if(m.source==="hs-key-sync"&&m.storeId===S){d=m.data||{};mir();}});'
      + 'mir();})();<\/script>';
  }

  /* Enabled state comes from keys.js — a disabled key keeps its storage but
     cannot be signed in with. */
  function keyEnabled(k) {
    if (window.HS_KEYS_ENABLED === false) return false;
    return !!k && k.enabled !== false;
  }

  /* Every key paired with the storage bound to it (used by the Key Storage panel). */
  function list() {
    return allKeys().map(function (k) {
      var s = read(k);
      return { key: k, store: s, storeId: id(k), scriptName: scriptName(k, s), stats: stats(s), enabled: keyEnabled(k) };
    });
  }

  function downloadScript(k) {
    var s = read(k);
    var file = 'hs-storage-' + scriptName(k, s) + '.js';
    window.HS.downloadText(scriptText(k, s), file, 'application/javascript');
    return file;
  }

  function copyScript(k, cb) {
    var text = scriptText(k, read(k));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { if (cb) cb(true); }, function () { if (cb) cb(false); });
    } else if (cb) cb(false);
  }

  return {
    id: id, read: read, write: write, stats: stats, fmt: fmt, allKeys: allKeys,
    entryText: entryText, shim: shim, scriptName: scriptName, setScriptName: setScriptName,
    scriptText: scriptText, bundleText: bundleText, importBundle: importBundle, pickImport: pickImport,
    keyFileName: keyFileName, keyEnabled: keyEnabled, list: list,
    downloadScript: downloadScript, copyScript: copyScript
  };
})();
