# Artifacts reference

[Back to the quick start](../README.md)

## Charts and dashboards

Use **Split** to edit Markdown and see the result. For a working example with charts, tables, and equations, import [expert-routing.md](expert-routing.md).

### Charts

Paste the entire block below, including the lines with three backticks, into a document:

````markdown
```chart
{
  "type": "bar",
  "title": "Tokens per expert",
  "labels": ["E1", "E2"],
  "series": {"Count": [42, 28]}
}
```
````

- **Type:** `bar`, `line`, `area`, or `scatter`.
- **Labels:** 1–1000 values. Numbers set X coordinates. Text labels such as `E1` and `E2` name categories.
- **Series:** up to six named lists. Each list needs one number per label, in the same order.
- **Axes:** use `xLabel` and `yLabel` for titles. Set `"logX": true` or `"logY": true` to start with a logarithmic axis.

Drag a rectangle to zoom. Double-click the plot or press **Reset** to zoom out. **Log X** and **Log Y** work independently. A log axis hides non-positive values and shows a warning. **View data** still shows the original numbers. If there are no usable points, the toggle is disabled.

### Dashboards

A dashboard lets several charts, metrics, and tables use the same data. Try [serving-dashboard.md](serving-dashboard.md) or paste this example into a document:

````markdown
```dashboard
{
  "xLabel": "Workers",
  "labels": [1, 2, 4, 8],
  "series": {
    "Throughput": [10, 19, 35, 61],
    "CPU": [20, 36, 57, 90]
  },
  "rows": [
    [
      {"type": "metric", "title": "Peak rate", "column": "Throughput", "stat": "max", "unit": "/s"},
      {"type": "progress", "title": "CPU", "column": "CPU", "goal": 100, "unit": "%"}
    ],
    [
      {"type": "line", "title": "Scaling", "columns": ["Throughput"], "logX": true},
      {"type": "table", "title": "Samples"}
    ]
  ]
}
```
````

Each list inside `rows` is one row of tiles. In this example, the first row shows two numbers and the second shows a chart and table.

| Tile | How to choose its data |
| --- | --- |
| Chart or `table` | Set `columns` to a list of series names. Omit it to show all series. |
| `metric` | Pick one `column` and a `stat`: `last` (default), `min`, `max`, `sum`, or `mean`. Use `unit` to append text to the result. |
| `progress` | Same as a metric, plus a positive `goal` for the full bar. |

The range controls filter every tile, including both endpoints in label order. For example, changing the upper limit from 8 workers to 4 changes the peak rate from 61/s to 35/s. Zoom affects just one plot. Filters, zoom, and scale changes don't create revisions.

### Equations and tables

Use `$x^2$` for inline math and `$$E = mc^2$$` in its own paragraph for a centered equation. For multiline equations, put the opening and closing `$$` on separate lines. Documents also support GitHub-style Markdown tables.

## Agent commands

Keep the server running. Open another terminal in the repository root and run `./src/cli.js --help` for the full command list. You can also use `pnpm artifact` in place of `./src/cli.js`.

### Work on a selection

Highlight text in **Write**, **Split**, or **Preview**, or select shapes on a canvas. Then ask the agent to read the selection:

```sh
./src/cli.js selection         # all connected tabs
./src/cli.js selection notes   # only the artifact named notes
```

Check the returned content and any attached instruction. Replace `TOKEN` below with the token for the selection you inspected. Use the matching artifact ID in place of `notes` or `board`.

```sh
./src/cli.js apply notes TOKEN 'Revised passage.'
./src/cli.js apply board TOKEN --style '{"strokeColor":"#2563eb"}'
```

- **Text:** `apply` replaces just the selected range. A Preview selection is read-only unless it matches the Markdown source exactly once. If needed, select the source in **Write**.
- **Canvas:** set `strokeColor` or `backgroundColor` to a six-digit hex color or `transparent`.
- **Expired token:** the selection changed, the artifact was saved, or the tab disconnected. Read the selection again before editing. Selections and requests stay in memory, not in history or exports.

### Edit a document by revision

An artifact ID is a name like `project-notes`. Use 1–64 lowercase letters, digits, hyphens, or underscores. Start with a letter or digit.

```sh
./src/cli.js list
./src/cli.js create example document
printf 'One draft. One commit.\n' | ./src/cli.js write example 1
./src/cli.js read example
```

Creating the document made revision 1. Writing the first sentence made revision 2. If `read` shows revision 2, pass **2**, not 3, to the next edit:

```sh
./src/cli.js replace example 2 'One draft' 'A shared draft'
./src/cli.js history example
./src/cli.js read example 2   # inspect the earlier version
```

Each search must match exactly once. Use `edit` to make several replacements in order. Either all succeed or nothing changes:

```sh
printf '%s' '[{"find":"shared","replace":"local"},{"find":"commit","replace":"revision"}]' | ./src/cli.js edit example 3
```

If the revision has changed, read the latest version and review the edit again. Artifacts doesn't automatically merge concurrent edits, even in different parts of a document.

### Import and export

Import creates a new artifact unless you supply an existing artifact's current revision. Export uses the latest saved version unless you specify a revision. It never overwrites an existing file.

```sh
./src/cli.js import draft ./draft.md
./src/cli.js import draft ./updated.md 1
./src/cli.js export draft ./original.md 1
./src/cli.js export draft ./report.html
./src/cli.js import board ./board.excalidraw
./src/cli.js export board ./diagram.html 1
./src/cli.js export board ./diagram.excalidraw
```

For a raw Excalidraw scene, run `./src/cli.js create board canvas` with an unused ID, then `./src/cli.js scene board 1 < scene.json`. This replaces the entire scene. Include `elements` and `files` with embedded images. Only import trusted scenes. The editor and server exclude `iframe` and `embeddable` elements.

Browser exports include unsaved edits. Interactive HTML requires JavaScript and includes the artifact's source, so recipients can inspect it. It doesn't include other artifacts or revision history.

## Storage and backups

**To back up your workspace, stop the server and copy the entire `.artifacts/` folder.** Copying only the database can leave out images. To back up a running server, use SQLite's `.backup` command first, then copy `assets/` if present. Restore the database and assets together.

By default, the server creates `.artifacts/` in the directory where you start it. To store your work in another project, run:

```sh
ARTIFACT_WORKSPACE=/path/to/project pnpm start
```

Add `.artifacts/` to that project's `.gitignore`. Imported and exported files don't sync with the workspace.

- `workspace.db` holds the latest content, author, timestamp, and revision history. SQLite manages the `-wal` and `-shm` files. Don't delete them.
- `assets/` holds canvas images, stored once per SHA-256 hash. Older revisions may still need an image after you remove it from a drawing.

## Development

| Command or setting | Purpose |
| --- | --- |
| `pnpm dev` | Build the browser app and start the local server. |
| `pnpm build` | Rebuild the app and offline viewers after client changes. Reload the browser afterward. |
| `pnpm start` | Start the server using the existing build. |
| `pnpm test` | Run the automated tests. |
| `PORT` | Change the default port (4317). Set it for both server and CLI. Use a different port for each running workspace. |
| `ARTIFACT_ACTOR` | Set the name recorded for CLI edits. Defaults to `agent`. |

### How edits work

- [Browser editor](../web/main.jsx): saves after 550 ms of inactivity, at least every four seconds during continuous editing while connected, and before switching artifacts.
- [Local server](../src/server.js): serves the loopback-only HTTP API. Requests are limited to 8 MiB. Read artifacts at `/api/artifacts`, `/api/artifacts/:id`, or `/api/artifacts/:id/history`. POST `{base, actor, value}` or `{base, actor, edits}` to the artifact URL. Creation requires `base: 0` and `kind`. Revision conflicts return HTTP 409. The `/api/events` stream sends revision metadata on connection and after saves.
- [SQLite store](../src/store.js): updates content and history in one transaction. It stores a patch when smaller than a snapshot, with full checkpoints at revision 1 and every 50 revisions. When upgrading a snapshot-only database, it checks every historical version before dropping the old table.

The [design notebook](design.html) contains early proposals and demos. It describes ideas beyond the features available today.
