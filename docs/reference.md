# Artifacts reference

[Back to the quick start](../README.md)

## Charts and dashboards

Select **Split** to see your Markdown and the formatted page side by side. To try a complete example, import [expert-routing.md](expert-routing.md).

### Charts

Paste this example into a document. Include the first and last lines with the three backticks.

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

The example draws two bars. The first value, 42, belongs to E1. The second, 28, belongs to E2.

| Field | What to enter |
| --- | --- |
| `type` | Choose `bar`, `line`, `area`, or `scatter`. |
| `title` | Give the chart a name. |
| `labels` | Enter 1 to 1,000 values. Use numbers for X coordinates or text for categories. |
| `series` | Name up to six lists of numbers. Enter one number per label, in label order. |
| `xLabel`, `yLabel` | Optional. Give each axis a title. |
| `logX`, `logY` | Optional. Set either field to `true` to start with a logarithmic scale on that axis. |

**Zoom:** Drag a rectangle inside the chart. Double-click the chart or click **Reset** to see the full range again.

**Change the scale:** Click **Log X** or **Log Y**. You can change each axis separately. A logarithmic scale can show only positive numbers. If the chart hides zero or negative values, it shows a warning. Select **View data** to see all the values.

If no points would remain visible, you cannot select that scale. You also cannot use **Log X** for text categories.

### Dashboards

A dashboard uses one set of data for all its charts, metrics, and tables. Import [serving-dashboard.md](serving-dashboard.md) or paste this example into a document:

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

Each item on the dashboard is a **tile**. Each list inside `rows` defines one row of tiles. The first row in the example shows the peak rate and CPU usage. The second row shows a chart and a table.

| Tile | How to select the data |
| --- | --- |
| Chart or `table` | Set `columns` to a list of series names. Omit `columns` to show all series. |
| `metric` | Set `column` to one series name. Use `stat` to select `last` (the default), `min`, `max`, `sum`, or `mean`. Use `unit` to add text after the number. |
| `progress` | Use the same fields as a metric. Set `goal` to a positive number. The bar is full when the value reaches the goal. |

**Try the range controls:** Change the upper limit from 8 workers to 4. The peak rate changes from 61/s to 35/s. The dashboard includes both ends of the range and uses the order in `labels`.

The range applies to all tiles. Zoom applies only to the chart you select. Changing the range, zoom, or scale does not save a new revision.

### Diagrams and images

Paste this block into **Write**. Select **Split** to see the sequence diagram next to its source.

````markdown
```mermaid
sequenceDiagram
    CPU->>GPU: Send batch 1
    GPU-->>CPU: Release buffer A
```
````

For a flowchart, start the block with `flowchart LR` instead of `sequenceDiagram`. See [the buffer example](ping-pong.md) for both diagrams. To draw or move shapes by hand, use **+ Canvas** instead.

To include an image in an offline export, paste the image into the Markdown editor. Artifacts inserts the image data into the document. The complete save request must fit within 8 MiB.

You can also use `![Description](https://example.org/plot.png)` or a single `<img src="https://example.org/plot.png" alt="Description">` tag. Click **Load** to contact the image host. Artifacts does not download linked images when you export. It does not read image files from paths on your computer.

### Equations and tables

- To put an equation in a sentence, use `$x^2$`.
- To center an equation, put `$$E = mc^2$$` in a separate paragraph.
- For an equation that spans several lines, put each `$$` on a line of its own.
- For tables, use GitHub-style Markdown. For a line break inside a cell, use `<br>`.
- A single newline in a paragraph acts like a space. End a line with two spaces or `<br>` for a hard break.
- You can use basic HTML such as `<sub>`, `<sup>`, `<details>`, and `<table>`. Artifacts filters HTML and removes scripts and custom styles. Put HTML examples in code fences to show the source.
- To write a literal dollar sign near math, escape it as `\$`.

## Agent commands

Keep the server running. Open a second terminal in the `artifacts` folder. Run `./src/cli.js --help` to list all commands. You can use `pnpm artifact` instead of `./src/cli.js`.

### Work on a selection

Highlight text in **Write**, **Split**, or **Preview**. On a canvas, select one or more shapes. When you see **Shared locally**, ask the agent to read the selection:

```sh
./src/cli.js selection         # all connected tabs
./src/cli.js selection notes   # only the artifact named notes
```

Check the selected text or shapes and read any attached instructions. In the commands below, replace `notes` or `board` with the artifact ID. Replace `TOKEN` with the token from the same selection.

```sh
./src/cli.js apply notes TOKEN 'Revised passage.'
./src/cli.js apply board TOKEN --style '{"strokeColor":"#2563eb"}'
```

- **Text:** The first command replaces only the selected text. In **Preview**, the text must match the Markdown source exactly once. If the selection is read-only, select the text in **Write** instead.
- **Canvas:** The second command changes the outline color of the selected shapes. Use `backgroundColor` to change the fill. Both fields accept a six-digit hex color or `transparent`.

The token expires when the selection changes, someone saves the artifact, or the tab disconnects. If the token expires, read the selection again and check it before you edit.

The server keeps selections and attached instructions in memory. It does not include them in revision history or exports.

### Edit a document by revision

Give each artifact a unique ID, such as `project-notes`. Use 1 to 64 lowercase letters, digits, hyphens, or underscores. Start with a letter or digit.

Each save creates a numbered version called a **revision**. Run these commands to create a document, write two sentences, and check the revision:

```sh
./src/cli.js list
./src/cli.js create example document
printf 'One draft. One commit.\n' | ./src/cli.js write example 1
./src/cli.js read example
```

The `create` command makes revision 1. The `write` command replaces the document contents and makes revision 2.

Use the revision you just read, not the revision you expect to create. If `read` shows revision 2, use **2** in the next command:

```sh
./src/cli.js replace example 2 'One draft' 'A shared draft'
./src/cli.js history example
./src/cli.js read example 2   # inspect the earlier version
```

Each search must match exactly once. The `edit` command applies replacements in order. If any replacement fails, the document stays at its previous revision.

```sh
printf '%s' '[{"find":"shared","replace":"local"},{"find":"commit","replace":"revision"}]' | ./src/cli.js edit example 3
```

If someone saves a newer revision, Artifacts rejects your edit. Read the latest revision and check your changes before you try again. Artifacts does not merge edits automatically, even when they affect different paragraphs.

### Import and export

- To create an artifact from a file, use `import` without a revision number.
- To replace an existing artifact, include its current revision number.
- To export an earlier revision, add its number after the file name. Otherwise, the command exports the latest saved revision.

The export command never overwrites a file. The examples below assume that you have the input files in the current folder.

```sh
./src/cli.js import draft ./draft.md
./src/cli.js import draft ./updated.md 1
./src/cli.js export draft ./original.md 1
./src/cli.js export draft ./report.html
./src/cli.js import board ./board.excalidraw
./src/cli.js export board ./diagram.html 1
./src/cli.js export board ./diagram.excalidraw
```

### Load an Excalidraw scene from JSON

Only load scenes from sources you trust. Include `elements` and `files` in the JSON. Embed any images in `files`. The editor and server do not accept `iframe` or `embeddable` elements.

Use an ID that does not exist yet. The `scene` command replaces the entire drawing.

```sh
./src/cli.js create sketch canvas
./src/cli.js scene sketch 1 < scene.json
```

### Share an HTML file

The browser exports your current draft, including unsaved changes. The command line exports a saved revision.

Recipients need a browser with JavaScript enabled. They can inspect the source of the exported artifact. The file does not contain other artifacts or revision history.

## Storage and backups

By default, the server creates a folder named `.artifacts/` where you start the server. It stores the database and any images in that folder.

**To back up the workspace:**

1. Stop the server.
2. Copy the entire `.artifacts/` folder. A copy of the database alone does not include canvas images.
3. Restart the server with `pnpm start`.

If you must keep the server running, first use the SQLite `.backup` command to copy the database. Then copy the `assets/` folder if it exists. Restore the database and the images together.

### Use a different workspace

To keep the workspace in another project, replace `/path/to/project` with its folder path:

```sh
ARTIFACT_WORKSPACE=/path/to/project pnpm start
```

Add `.artifacts/` to the project's `.gitignore`. Changes in the workspace do not update files you imported or exported.

### Files in the workspace

- `workspace.db` contains the current content, author, time of each save, and revision history. SQLite manages the `-wal` and `-shm` files. Do not delete them.
- `assets/` contains canvas images. The server uses a SHA-256 hash to store each image only once. Keep the files even if you remove an image from a drawing. An earlier revision can still use that image.

## Development

| Command or setting | Purpose |
| --- | --- |
| `pnpm dev` | Build the browser app and start the local server. |
| `pnpm build` | Rebuild the app and offline viewers after client changes. Reload the browser afterward. |
| `pnpm start` | Start the server using the existing build. |
| `pnpm test` | Run the automated tests. |
| `pnpm test:render` | Build and check the preview and offline export in Chromium at three widths. Run `pnpm exec playwright install chromium --only-shell` once first. |
| `PORT` | Change the default port (4317). Set it for both server and CLI. Use a different port for each running workspace. |
| `ARTIFACT_ACTOR` | Set the name that appears in the history for command-line edits. The default is `agent`. |

### When the browser saves changes

The [browser editor](../web/main.jsx) saves your work when you pause for 550 ms or switch artifacts. If you edit continuously, it saves at least once every four seconds while connected.

### Local HTTP API

The [server](../src/server.js) accepts requests only from the local computer. The maximum request size is 8 MiB. Replace `:id` with the artifact ID.

| Request | Result |
| --- | --- |
| `GET /api/artifacts` | List the artifacts in this workspace. |
| `GET /api/artifacts/:id` | Read the current revision. |
| `GET /api/artifacts/:id/history` | List the saved revisions. |
| `POST /api/artifacts/:id` | Create or update an artifact. |
| `GET /api/events` | Receive revision information when you connect and after each save. |

For an update, send `{base, actor, value}` to replace the content or `{base, actor, edits}` to apply text replacements. Set `base` to the revision you read. For a new artifact, set `base` to `0` and include `kind` (`document` or `canvas`).

If the base revision is out of date, the server returns HTTP 409. Read the current revision before you try again.

### How the server stores revisions

The [SQLite store](../src/store.js) saves the content and its history in one transaction. It saves a full copy at revision 1 and every 50 revisions. For other revisions, it saves only the changes if they take less space than a full copy.

Older databases stored a full copy of every revision. During an upgrade, the server checks each revision before it removes the old table.

The [design notebook](design.html) includes interactive examples and proposals for future features.
