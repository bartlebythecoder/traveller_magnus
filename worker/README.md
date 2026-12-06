# Usage counter (Cloudflare Worker)

Anonymous counts for the live app: one per page load, and one per generation started from the
right-click menu or a generation shortcut, named after the menu item (for example
`full-mgt2e-bu`). The Worker stores only the UTC date, the name and a total. The privacy note
users see is `faq.md` question 22.

The app side is `countUsage()` in `js/core.js` (it sends only from `bartlebythecoder.github.io`,
so local copies and the Netlify test copy send nothing, and it honours Do Not Track and Global
Privacy Control), the menu listener in `setupContextMenu()`
(`js/ui_menus.js`) and the four shortcut lines in `js/keyboard_shortcuts.js`.

## First deploy (run inside `worker/`)

```
npx wrangler login
npx wrangler d1 create aasb-usage
```
Copy the `database_id` it prints into `wrangler.toml`, then:
```
npx wrangler d1 execute aasb-usage --remote --file=schema.sql
npx wrangler deploy
```
Put the `https://aasb-usage-counter.<account>.workers.dev/hit` address it prints into
`USAGE_COUNTER_URL` in `js/core.js`.

## Reading the counts

```
npx wrangler d1 execute aasb-usage --remote --command "SELECT day, SUM(n) AS loads FROM hits WHERE event='load' GROUP BY day ORDER BY day DESC LIMIT 30"
npx wrangler d1 execute aasb-usage --remote --command "SELECT event, SUM(n) AS total FROM hits WHERE event<>'load' GROUP BY event ORDER BY total DESC"
```
The same SQL also runs in the Cloudflare dashboard (Storage & Databases → D1 → aasb-usage →
Console).

## Adding a generate item to the menu

Its id (without `ctx-`) must be added to `EVENTS` in `analytics-worker.js` and the Worker
redeployed, or its counts are dropped.
