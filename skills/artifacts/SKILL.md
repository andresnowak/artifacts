---
name: artifacts
description: Use the local Artifacts app to create or edit Markdown documents, Mermaid diagrams, images, charts, dashboards, and Excalidraw drawings. Use when the user refers to a selection in Artifacts or wants an offline HTML export.
---

# Artifacts

Run commands from the Artifacts repository. If you are elsewhere, use `~/developer/artifacts` or resolve this skill's real directory and go up two levels.

Run `./src/cli.js selection` for a selection or `./src/cli.js list` to find an artifact. If the server is offline, start it with `pnpm start` in a separate terminal. For the first build, follow `README.md`. The default address is `http://127.0.0.1:4317`. Use the same `PORT` for the server and CLI.

## Work on a selection

Check the artifact ID, selected content, and attached request. If the target is unclear, ask the user. For an explanation, answer without editing.

To edit, use the ID and token from the same selection. Replace the placeholders below.

```sh
./src/cli.js apply ID TOKEN 'Revised text'
./src/cli.js apply ID TOKEN --style '{"strokeColor":"#2563eb"}'
```

If the token expires, check the selection again. For a read-only preview selection, ask the user to select the Markdown in **Write**.

## Create, edit, or share

```sh
./src/cli.js import report ./report.md
./src/cli.js create board canvas
./src/cli.js read report
./src/cli.js replace report REVISION 'unique text' 'new text'
./src/cli.js export report ./report.html
```

Use the revision you just read. If it changes, read the latest version and review the edit before you retry. Never edit the workspace database directly.

Use fenced `mermaid` blocks for inline flowcharts and sequence diagrams. Use Excalidraw for freehand drawings. For offline images, embed image data in Markdown instead of linking to files or websites.

Use fenced `chart` or `dashboard` blocks for plots. See `docs/serving-dashboard.md` for an example and `docs/reference.md` for the full syntax. Use absolute paths for files outside the repository.

After a save, give the user the artifact link, for example `http://127.0.0.1:4317/#report`. After an export, give the file path.
