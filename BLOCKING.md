# Blocking access keys — manual

Blocking refuses a key **and** tells the person why. Everything is controlled from
`js/keys.js` (standalone) or `src/lib/studio/keys.js` (React app). The same manual
is inside the studio: **🚫 Key blocking manual** in the standalone side rail, and the
**Key blocking** card on the User Account page of the app.

---

## 1. Block a key

Add two fields to the key's line in `keys.js`:

```js
{ key: 'htmlstudio', tier: 'dev', label: 'Developer access', enabled: true,
  blocked: true, blockedReason: 'Access paused — invoice unpaid.' }
```

| field | meaning |
| --- | --- |
| `blocked: true` | the key can no longer unlock the studio |
| `blockedReason: '…'` | the sentence shown on the block notice |
| `blocked: false` or the field missing | the key works normally |

Save the file and reload the studio. No other change is needed.

## 2. What the user sees

As soon as a blocked key is submitted — on the lock screen or in the Terminal with
`key <password>` — a full-screen notice covers the whole studio:

- the headline **Access blocked**
- the key's `label` and `username` (so they know which key it was)
- **Reason for the block**, your `blockedReason` word for word
- a **Use a different key** button that returns to the sign-in form

Nothing behind it is reachable: files, tabs, preview and terminal are all covered.
If no `blockedReason` was set, the notice says "No reason was given.".

## 3. Unblock a key

Set `blocked: false` (or delete both fields). The reason text can stay — it is
ignored while `blocked` is not `true`. Unblocking never loses data: the key's own
key storage, the project files and the settings stay exactly as they were.

## 4. What happens to a session that was already unlocked

A blocked key stops validating, so the studio re-reads the session on the next
page load and finds nothing valid: the lock screen comes back and the blocked key
is refused there. Nothing is deleted, and no other key is affected.

## 5. Blocked vs disabled vs master switch

| control | effect | what the person sees |
| --- | --- | --- |
| `blocked: true` + `blockedReason` | this key is refused | full-screen block notice with your reason |
| `enabled: false` | this key is switched off | "invalid credentials" (silent) |
| `HS_KEYS_ENABLED = false` / `ACCESS_KEYS_ENABLED = false` | every key is refused | "all keys are switched off" notice |

Use `blocked` when the person should know why, `enabled: false` when you want the
key to simply stop existing, and the master switch for a full shutdown.

## 6. Blocking in both builds

Two key files exist and must be kept in sync:

- standalone / GitHub build — `js/keys.js` (`window.HS_KEYS`)
- React app — `src/lib/studio/keys.js` (`ACCESS_KEYS`)

Copy the same `blocked` / `blockedReason` fields into both lists so a key is
blocked everywhere. A key that is blocked only in the standalone build still works
in the React app.

## 7. Owner checks

With an owner key, the Terminal shows block state:

- `keys list` — every key with its tier, and `BLOCKED: <reason>` next to a blocked key
- `keys` — only the tiers that can currently unlock the studio (blocked keys excluded)
- `audit` — the active key, tier and storage of the session

## 8. Tips

- The reason is shown to the person — keep it factual and short.
- One reason per key; keep the line in place so you can unblock later.
- Blocked keys still keep their own key storage untouched.
- Never put a password or personal data in `blockedReason` — it is displayed on screen.
