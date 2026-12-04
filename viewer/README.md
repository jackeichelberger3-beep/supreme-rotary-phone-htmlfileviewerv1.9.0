# Viewer shell

`viewer/viewer.js` is what "New tab" opens. Instead of a bare `about:blank`
document it puts a small operating-system style shell around the page:

- **Menu** — top right. A Linux Mint style panel: search box, a rail of
  categories, and the items of the selected category.
- **Taskbar** — bottom. Start button, one chip per open panel, FPS/RAM meters,
  clock.
- **Panels** — floating, draggable windows for every tool.

## Menu sections

| Section | What it holds |
| --- | --- |
| File Controls | Open new file, recent files, reload, close (back to the studio), save snapshot, file information (name, size, modified, path) |
| Appearance | Dark/light, Cyberpunk / Hacker Green / Windows 11 / Retro CRT themes, background blur, accent colour, transparency, font |
| Viewing Tools | Zoom in / out / reset, fullscreen, reader mode, print |
| Developer | HTML source, live inspector, console, page errors, performance monitor, network activity, DOM tree |
| Information | Title, element count, images loaded, CSS and JS files, memory estimate, load time |
| Security | Scripts running, local storage usage, cookies, JavaScript / images / audio toggles |
| Quick Actions | Copy source, copy URL, print, download, export HTML, bookmark |
| Media | Play/pause, mute, volume, playback speed, picture-in-picture |
| System | Task manager, running pages, window manager, workspace switcher |
| Extras | Command palette (`Ctrl+P`), CSS injector, notes, to-do, clock, music player, calculator, colour picker, terminal |
| Advanced | Sandbox rating, live inspector, time travel (snapshots), split view |

## Storage

Everything the viewer saves goes to the **signed-in key's store** through
`postMessage({ source: 'hs-key-store' })`, so each key keeps its own data:

```
viewer.settings    theme, accent, transparency, font, toggles
viewer.recent      recently opened files
viewer.snapshots   saved page states (time travel)
viewer.bookmarks   bookmarked pages
viewer.notes       notes panel text
viewer.todos       to-do items
viewer.css         custom CSS
ls:<file>          the page's own localStorage, one bucket per file
```

A page's own `localStorage` is redirected into that bucket, so it no longer
lands in the shared browser storage and it travels with the key's storage
script when you export it.
