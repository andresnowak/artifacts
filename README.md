# Artifacts

Artifacts is a local workspace where you and a coding agent can edit the same document or drawing. You work in a browser. The agent runs commands in a terminal. Changes appear in the browser automatically.

Use it to write Markdown with equations, build interactive dashboards, or sketch diagrams in Excalidraw. You can use Artifacts on your own, too. The app needs no cloud account, model API key, or agent plugin.

## Get started

Install [Node.js 24 or newer](https://nodejs.org/) and [pnpm](https://pnpm.io/installation), then run:

```sh
git clone https://github.com/andresnowak/artifacts.git
cd artifacts
pnpm install --frozen-lockfile
pnpm dev
```

Open **[http://127.0.0.1:4317](http://127.0.0.1:4317)**. Leave the terminal running while you work.

| To… | Choose… |
| --- | --- |
| Write a note or report | **+ Document**. Use **Split** to see Markdown and the rendered page side by side. |
| Draw a diagram | **+ Canvas** to open an Excalidraw drawing. |
| Try a dashboard | **Import** → [docs/serving-dashboard.md](docs/serving-dashboard.md) → **Preview**. Change the request range to update every chart, or drag a rectangle to zoom into one. |

Edits save automatically. Wait for **Saved** before closing the tab. Next time, run `pnpm start` from the same folder to reopen your workspace.

## Ask an agent to edit a selection

1. Highlight a sentence in **Write** or select a shape on the canvas.
2. Wait for **Shared locally**. Keep the tab open.
3. In your agent’s chat, give it a task. For example:

   > From the Artifacts repo, run `./src/cli.js selection`. Rewrite the selected sentence in plain English and use `./src/cli.js apply` to replace just that sentence.

**Add request** attaches instructions to your selection. It doesn’t send a message, so you still need to prompt the agent in chat. Click **×** to stop sharing.

If someone saves a newer version while you’re editing, Artifacts keeps your draft. Choose **Save as a copy** to keep both versions.

## Share your work

- **Export → Interactive HTML** creates one file anyone can open offline in a browser. Charts, filters, and canvas navigation still work.
- **Export → Source file** saves an editable `.md` or `.excalidraw` file. Use **Import** to open it as a new artifact.

Exports are snapshots. Later edits stay in your local workspace, under `.artifacts/`. Keep the server on your own machine: it has no login or access controls.

## Learn more

[Charts and dashboards](docs/reference.md#charts-and-dashboards) · [Agent commands](docs/reference.md#agent-commands) · [Storage and backups](docs/reference.md#storage-and-backups) · [Development](docs/reference.md#development)
