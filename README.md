# Stratum OS

**A little closer to thought.** An intent-first desktop shell prototype with inspectable, reversible file operations.

**[Try the public desktop](https://stratum-os-james.jamesbonds520.chatgpt.site)** · [Source](https://github.com/Jameslovecs/stratum-os)

Stratum explores an AI-centered operating-system interface. This release is a working desktop shell and a confined local filesystem host. **It is not a new kernel, bootable distribution, replacement window manager, or Windows/macOS replacement.** The public sandbox uses a deterministic command parser. Open-ended AI planning is available through an optional local Ollama model.

## Try it in 60 seconds

1. Open the public desktop; no account or API key is needed.
2. Click **Organize my workspace**. Inspect the proposed moves, then **Run plan**.
3. Open **Files → Documents**, select a document, edit it, and **Save file**.
4. Open **Terminal** and enter `cat /Documents/ideas.txt`.
5. Open **Activity** and undo your last change.
6. In **Settings**, export a backup. The public demo stores files in your browser, not on the server.

## Run locally

Requires Python 3.10+; Node 20+ is only needed for JavaScript tests. No package installation, API key, or paid service is required.

```sh
git clone https://github.com/Jameslovecs/stratum-os.git
cd stratum-os
python3 native/host.py
```

Open `http://127.0.0.1:4173`. The **Local host** badge confirms native mode. Real text files are stored under `~/.local/share/stratum/workspace`. Metadata and up to 15 undo snapshots live in `~/.local/share/stratum/state.json`.

A different port or isolated directory:

```sh
python3 native/host.py --port 4180 --data-dir /path/to/new-stratum-data
```

Use a dedicated data directory. The host refuses to initialize over a nonempty workspace without its metadata. The host intentionally binds only to loopback. Do not put it behind a public reverse proxy.

For the browser-only sandbox on your computer:

```sh
python3 -m http.server 4175 --directory dist
```

Browser and native workspaces are separate. Transfer them with **Export backup → Import backup**. Imports replace the current workspace and can be undone. Files are text-only, up to 200,000 characters each, 500 files and 500 folders, and 2,000,000 total text characters. Browser quota may be reached earlier because undo history also occupies storage; export important work regularly.

## Local AI (optional)

Install [Ollama](https://ollama.com/) separately and download a model your machine can run. Model downloads require disk space and an Internet connection; inference runs locally without a paid API. Check the model license before redistributing a model.

```sh
ollama pull qwen2.5:3b
ollama serve
```

If the Ollama desktop app is already serving, the second command is unnecessary. In another terminal:

```sh
STRATUM_MODEL=qwen2.5:3b python3 native/host.py
```

Open **Settings → Enable local AI**. Stratum sends the request and bounded workspace context to `127.0.0.1:11434` only. Context includes the first 40 files, with at most 4,000 characters per file. The model returns a JSON plan; the browser validates it and displays every action and proposed write content before execution. Invalid plans fail closed. No arbitrary shell commands run.

If Ollama is missing, the UI displays an error; disable local AI to return to built-in commands. This repository contains no model weights or API credentials. Actual model inference was not verified in the initial release environment; the optional integration and missing-service behavior are provided for local testing.

## Linux desktop session

A Linux prototype should build on a proven kernel before replacing lower layers. This release supplies a fullscreen shell launcher for an **existing Linux graphical session**:

```sh
./native/start-session.sh
```

Prerequisites: Python 3.10+, Chromium (or Google Chrome), and an active X11/Wayland desktop. The launcher starts the local host, opens an isolated Chromium app window in fullscreen, and stops the host when the browser process exits. Use the desktop's normal close-window shortcut (typically Alt+F4) to exit. No system files or login settings are changed.

The launcher has been syntax-checked; a full Linux graphical session was not available during initial verification. It is not a display-manager session, compositor, installer, or boot image. Future OS-level work would require a Wayland compositor integration, a capability broker with per-agent identities, process isolation, device management, and a signed update mechanism.

## Supported built-in intents

- `Organize my workspace` — move loose files into Documents; keep Welcome.md on the desktop.
- `Create a project called Apollo` — create a folder, README, and task list.
- `Create a note called Ideas` — create an editable Markdown file.
- `Find launch` — search file names and contents.
- `Open files`, `Open terminal`, `Open activity`, `Open settings`.

The built-in parser recognizes these forms; it is not a general language model and does not fabricate answers to unsupported requests.

### Workspace terminal

`help`, `pwd`, `ls [path]`, `cat <file>`, `mkdir <path>`, `touch <file>`, `mv <file> <destination>`, `rm <file>`, `clear`.

Paths are relative to workspace root. Quote names containing spaces. This terminal operates through the same validated file engine as the UI; it does not spawn an OS shell. Commands that change files run immediately because typing the command is the instruction. Undo remains available.

### Shortcuts

- Command/Ctrl+K: command center.
- Command/Ctrl+S: save the open editor.
- Escape: close a dialog; unsaved editor changes prompt before discarding.

## Architecture

```text
Desktop UI ── intent parser / optional Ollama planner
    │                     │
    │                reviewable plan
    │                     │
    └──────────── validated workspace engine
                           │
                    atomic transaction + undo
                           │
              ┌────────────┴────────────┐
         browser storage          localhost host
                                  dedicated real files
```

- `dist/engine.js`: pure workspace operations, validation, built-in intent planning, terminal interpreter.
- `dist/app.js`: accessible desktop UI, persistence, plan review, editor, history, backups.
- `dist/style.css`: responsive desktop and mobile layout, CSS landscape backgrounds.
- `native/host.py`: Python standard-library HTTP server, filesystem adapter, revision conflicts, same-origin and CSRF checks, local Ollama proxy.
- `native/start-session.sh`: optional Linux fullscreen launcher.
- `tests/`: behavior tests for transactions, persistence, conflicts, path safety, and HTTP access controls.

The native host stages a complete new workspace, renames the previous directory aside, swaps in the new one, and writes metadata. Ordinary write errors restore the previous directory. External file changes increment the revision and invalidate undo snapshots, preventing stale browser writes from silently overwriting them. Reload the UI after editing files in another app. File permissions, timestamps, binary formats, and concurrent external writes during the narrow commit window are not preserved/fully coordinated; use a dedicated text workspace.

### Interrupted-save recovery

If the process or machine stops during a directory swap, startup refuses to proceed while `workspace.previous` exists. Stop all Stratum hosts, back up the entire data directory, inspect `workspace` and `workspace.previous`, then restore the desired tree manually and move the other tree outside the data directory. On the next startup, the host scans real files, updates its revision, and clears stale history. This release does not claim power-loss durability.

## Security and privacy boundaries

- Public sandbox: no backend data collection, accounts, shared files, analytics, or API keys. Workspace content remains in browser local storage. Hosting receives ordinary page requests, and Google Fonts receives font requests; system-font fallbacks work if those requests are blocked.
- Native mode: loopback binding, strict Host/Origin checks, random in-memory CSRF token, no permissive CORS, no arbitrary process execution, and a dedicated workspace. Symlink entries and traversal paths are rejected.
- Local AI is opt-in. File context is untrusted input; model output must pass the same engine validation and human plan review.
- Undo history contains prior file contents. Deleting a file does not securely erase its historical contents. Exported backups omit history.
- Local users/processes with access to the same account can read the workspace. This is a personal developer prototype, not a hardened multi-user OS.
- Do not commit personal workspaces, credentials, `.env` files, model caches, or local runtime data. None is required for this repository.

## Test

```sh
npm test
# equivalent, no npm dependencies:
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
sh -n native/start-session.sh
```

Initial release verification: 16 automated tests; manual browser checks for organize/review/execute, file editing, persistence after reload, terminal reads, and undo; desktop and mobile layout inspection. See the release notes for limitations.

## Hosting and cost

The public site is a static deployment on Sites. Only `dist/` is served. The native Python host and local data are never deployed to the public website. No paid API, paid hosting upgrade, or domain purchase is enabled.

You can also serve `dist/` on any static HTTPS host. No build step is needed. `.openai/hosting.json` records the Sites project ID for the initial deployment; use your own project identity if forking to a new Site.

## License

MIT. See [LICENSE](LICENSE).
