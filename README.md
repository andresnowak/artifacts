# Artifacts

Use Artifacts to write Markdown documents with equations, build interactive dashboards, and draw diagrams in Excalidraw. Your work stays on your computer.

You can work alone or with a coding agent. You edit in the browser. The agent uses the terminal to edit the same document or drawing. Its changes appear in your browser automatically.

Artifacts does not require a cloud account, a model API key, or an agent plugin.

## Get started

Install [Git](https://git-scm.com/downloads), [Node.js 24 or later](https://nodejs.org/), and [pnpm](https://pnpm.io/installation).

Run these commands in a terminal to download Artifacts and start the local server:

```sh
git clone https://github.com/andresnowak/artifacts.git
cd artifacts
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://127.0.0.1:4317](http://127.0.0.1:4317) in your browser. Keep the terminal open while you work.

To start the server again later, run `pnpm start` in the `artifacts` folder.

## Create a document or drawing

- To write a note or report, click **+ Document**. Select **Split** to see the Markdown and the formatted page side by side.
- To draw a diagram, click **+ Canvas**. Artifacts opens a blank Excalidraw canvas.

To add a diagram to a document, use a [Mermaid block](docs/reference.md#diagrams-and-images). You can also paste an image into **Write** or the Markdown side of **Split**.

Artifacts saves your changes automatically. Wait for **Saved** before you close the browser tab.

If another user or agent saves a newer version, Artifacts keeps your draft. Click **Save as a copy** to keep both versions.

## Try the sample dashboard

1. Click **Import** and select [docs/serving-dashboard.md](docs/serving-dashboard.md) in the `artifacts` folder.
2. Confirm the suggested name and select **Preview**.
3. Change the range under **Concurrent requests**. All charts, metrics, and the table update together.
4. Drag a rectangle inside one chart to zoom in. Click **Reset** to see the full range again.

## Ask an agent to edit a selection

If your agent supports [Agent Skills](https://agentskills.io/), you can install the [Artifacts skill](skills/artifacts/SKILL.md). From the repository folder, run these commands once on macOS or Linux:

```sh
mkdir -p ~/.agents/skills
ln -s "$PWD/skills/artifacts" ~/.agents/skills/
```

Reload your agent’s skills or start a new session. The skill is optional. Any agent with terminal access can use the commands below.

1. Open a document and select **Write**.
2. Highlight a sentence. Wait for **Shared locally** and keep the tab open.
3. Send this message to your agent in chat:

   > In the `artifacts` folder, run `./src/cli.js selection`. Rewrite the selected sentence in plain English. Use `./src/cli.js apply` to replace only that sentence.

You can also select shapes on a canvas and ask the agent to change their color.

To attach instructions to a selection, click **Add request**. This does not notify the agent. Ask the agent in chat to read the selection. To stop sharing the selection, click **×**.

## Share your work

- To let someone view your work offline, select **Export → Interactive HTML**. They can open the file in a browser, filter data, and zoom in on charts or drawings.
- To let someone edit your work, select **Export → Source file**. They can import the `.md` or `.excalidraw` file into their own workspace.

Exported files do not update when you make changes. Export a new file to share the latest version.

Artifacts stores your workspace in `.artifacts/`. Keep the server on your computer. It has no login or access controls.

## Learn more

[Charts and dashboards](docs/reference.md#charts-and-dashboards) · [Agent commands](docs/reference.md#agent-commands) · [Storage and backups](docs/reference.md#storage-and-backups) · [Development](docs/reference.md#development)
