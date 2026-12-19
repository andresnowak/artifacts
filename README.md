# Artifacts

Local, shared editing for a person in a browser and agents with shell access. No model API, harness plugin or cloud account is required. The [design notebook](docs/design.html) records the original proposals and demos, not the implementation status.

## Run

Use Node 24+ and pnpm. From this directory:

```sh
pnpm install --frozen-lockfile
pnpm dev                # builds the client, then starts the local server
# http://127.0.0.1:4317
```

After the first build, `pnpm start` runs the server. Run `pnpm build` again after client changes and reload the page. `pnpm test` runs the engine and HTTP tests. Set `PORT` in both shells to change the port.

Notes and Excalidraw canvases save automatically after a 550 ms pause, at least every four seconds during continuous editing while connected, and before switching artifacts. Wait for **Saved** before closing the tab. Other tabs receive updates. A conflicting draft stays visible and can be saved under a new ID or discarded.

Notes store plain Markdown. **Split** shows source and live preview; **Write** and **Preview** use the full pane. KaTeX renders inline math like `$x^2$` and display math like `$$E = mc^2$$` in its own paragraph. Use separate `$$` lines for multiline equations. Preview runs locally, without sending content to a rendering service.

### Charts and dashboards

Use Markdown tables or a fenced `chart` block containing JSON. Edit the values in Split for a live preview. Choose `bar`, `line`, `area` or `scatter`. Supply 1–1000 labels and up to six named series with one number per label. Numeric labels are X coordinates; text labels are categories. Optional `xLabel` and `yLabel` name the axes.

```chart
{"type":"bar","title":"Tokens","labels":["E1","E2"],"series":{"Count":[42,28]}}
```

Drag a rectangle inside the plot to zoom. Double-click or press **Reset** for the full range. Toggle **Log X** and **Log Y** separately, or set `"logX":true` and/or `"logY":true` for the initial view. Log axes require positive numeric values. Non-positive points on a log axis are omitted with a warning, not changed in the data table. A scale with no usable points is disabled.

A `dashboard` block shares one dataset across rows of tiles. The From/To range updates every tile, inclusive, in label order. Zoom applies only to the individual plot. Filters, zoom and axis toggles are local to the viewer and don't write revisions.

```dashboard
{
  "xLabel":"Workers", "labels":[1,2,4,8],
  "series":{"Throughput":[10,19,35,61],"CPU":[20,36,57,90]},
  "rows":[
    [{"type":"metric","title":"Peak rate","column":"Throughput","stat":"max","unit":"/s"},
     {"type":"progress","title":"CPU","column":"CPU","goal":100,"unit":"%"}],
    [{"type":"line","title":"Scaling","columns":["Throughput"],"logX":true},
     {"type":"table","title":"Samples"}]
  ]
}
```

- Charts and tables take `columns` (defaults to all series). Each inner array defines one responsive row.
- Metrics and progress bars take a `column`, optional `unit` suffix and `stat`: `last` (default), `min`, `max`, `sum` or `mean`. Progress bars also need a positive `goal`.
- Try the [serving dashboard](docs/serving-dashboard.md) or [routing report](docs/expert-routing.md). Both work in the editor and standalone HTML.

## Agent interface

With the server running, use `./src/cli.js` or `pnpm artifact` from the project root. IDs are lowercase slugs. Set `ARTIFACT_ACTOR` for attribution (default `agent`).

```sh
./src/cli.js create example document
printf 'One draft. One commit.\n' | ./src/cli.js write example 1
./src/cli.js read example
./src/cli.js replace example 2 'One draft' 'A shared draft'
./src/cli.js history example
./src/cli.js read example 1
```

The number on a write is the **base revision you read**, not the desired new revision. On conflict, read the latest state and reconsider the change. Don't retry blindly. `replace` requires a unique exact match. For a batch, all replacements must match in order or nothing commits:

```sh
printf '%s' '[{"find":"shared","replace":"local"},{"find":"commit","replace":"revision"}]' | ./src/cli.js edit example 3
```

Use `create board canvas`, then `scene board 1 < scene.json` for a trusted Excalidraw scene with `elements` and `files`. The editor and server exclude `iframe` and `embeddable` elements. Run `./src/cli.js --help` for all commands.

### Collaborating on a selection

Highlight text in Write, Split or Preview, or select shapes on the canvas. **Shared locally** means a local agent can read that selection. Click **Add request** to attach a short instruction, then ask the agent in chat to check your selection. This doesn't send a message to any model. Use **×** to stop sharing.

```sh
./src/cli.js selection                  # selections from all connected tabs
./src/cli.js selection notes            # filter by artifact
./src/cli.js apply notes TOKEN 'revised passage'
./src/cli.js apply board TOKEN --style '{"strokeColor":"#2563eb"}'
```

Use the returned token only for the selection you inspected. Text edits replace the exact range; a Preview quote without a unique literal Markdown match is read-only. Select the source in Write to edit it. The canvas command accepts six-digit hex colors or `transparent` for `strokeColor` and `backgroundColor`. Changes commit atomically against the selected revision. A changed selection, a new revision or a disconnected tab invalidates the token. Selection data and instructions stay in server memory, not history or exported files.

## Workspace storage and separate files

By default the server keeps the workspace under `.artifacts/` in its working directory. To use a different project, start it with `ARTIFACT_WORKSPACE=/path/to/project pnpm start`. Each workspace has one SQLite database. Use different ports if several workspaces are open at once.

- `workspace.db` stores the current Markdown or scene for each artifact, plus actor, time and revision history. SQLite manages `workspace.db-wal` and `workspace.db-shm`; do not delete them.
- `assets/` is created on the first canvas image. Canonical base64 attachments are stored as immutable binary files named by SHA-256. Different scenes and revisions can share the same bytes. Do not remove files based only on the latest scene: historical revisions may need them.
- On save, the current version and its history entry change in one transaction. History stores a text patch of the serialized value when smaller than a full snapshot, with checkpoints at revision 1 and every 50th revision. Opening an existing snapshot-only database performs a transactional migration and checks every historical value before dropping the old table.

Choose **Export → Interactive HTML** for a single offline file. Open it in a browser with JavaScript enabled. Charts, math, theme switching and canvas navigation work without the workspace or an internet connection. The file includes the selected content and its renderer, not other artifacts or revision history. It is a snapshot, not access control: recipients can inspect the embedded source. The browser exports what you see, including unsaved edits; the CLI exports a saved revision.

Use **Export → Source file** for editable `.md` or `.excalidraw` files. **Import** creates a new artifact from either source format. The CLI can also replace a known revision or export a historical version:

```sh
./src/cli.js import draft ./draft.md          # fails if draft exists
./src/cli.js import draft ./updated.md 1      # replace only if still at r1
./src/cli.js export draft ./original.md 1     # no overwriting existing files
./src/cli.js export board ./board.excalidraw
./src/cli.js export draft ./report.html
./src/cli.js export board ./diagram.html 2
```

**Backups:** Stop the server and copy the entire `.artifacts/` directory, not just `workspace.db`. To back up a running server, use SQLite's `.backup` command first and copy the immutable `assets/` directory afterward. Keep both together when restoring.

## Boundaries

- `src/store.js`: one guarded transaction per artifact. No automatic merge, even for disjoint edits. Canvas writes currently replace the scene, not individual shapes.
- `src/server.js`: loopback-only HTTP API at `/api/artifacts`, `/api/artifacts/:id` and `/api/artifacts/:id/history`. POST `{base, actor, value}` or `{base, actor, edits}` to the ID. Creation uses `base: 0` and `kind`. Revision conflicts return HTTP 409. `/api/events` streams current revision metadata on connection and after commits; clients fetch the contents they need.
- `web/`: React editor with an on-demand Excalidraw canvas and bundled local fonts. No A2UI runtime yet. Next: addressable edits by block or element, then A2UI views bound to the same engine. Visual styling is intentionally provisional.
- Local trusted use only: no authentication, no remote exposure, no untrusted scene imports. Requests are limited to 8 MiB. Workspace data is ignored by Git in this repo. Add `.artifacts/` to the ignore file in any other project used as a workspace.
