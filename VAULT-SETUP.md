# Create an Obsidian vault for OpenCode

OpenCode Brain is the agent's small, always-loaded memory. The Obsidian vault is the larger, on-demand store for real work: meeting notes, client records, research, project documents and the cross-project todo list.

Run this once on your laptop. After that, every OpenCode session can read the vault map and work in the vault without mixing personal notes into project repositories.

## What you need

- [Obsidian](https://obsidian.md) installed (free for personal use)
- Node 18 or newer
- OpenCode installed and configured
- This repository cloned and initialised with `node tools/init.mjs`

## 1. Create the vault from the basic template

The starter files live in [`vault-template/`](vault-template/). You always get these root notes:

| Path | Use it for |
|---|---|
| `README.md` | Vault home note |
| `vault-index.md` | Map of the folders in the vault |
| `memory.md` | Session history, newest entry first |
| `.gitignore` | Keeps `.obsidian/`, `.trash/` and `secrets/` out of Git |

You choose which optional folders to create. The script asks nothing by itself; the AI installer in `prompt.md` asks, then passes the answer with `--folders` or `--skip-folders`.

| Folder | Starter note | Use it for |
|---|---|---|
| `inbox/` | `README.md` | Quick captures that still need sorting |
| `tasks/` | `todo-list.md` | Cross-project task tracker |
| `projects/` | `README.md` | Project briefs, plans and decisions |
| `clients/` | `README.md` | Client records and history |
| `research/` | `README.md` | Links, articles and topic notes |
| `docs/meetings/` | `README.md` | Cleaned meeting notes and action items |
| `templates/` | `meeting.md`, `research.md` | Reusable note formats |
| `archive/` | `README.md` | Finished or inactive material |

**Windows (PowerShell), choosing folders:**

```powershell
node tools/vault.mjs "$env:USERPROFILE\Documents\opencode-vault" --name "My Vault" --folders "inbox,tasks,projects,templates"
```

**macOS / Linux, choosing folders:**

```bash
node tools/vault.mjs ~/Documents/opencode-vault --name "My Vault" --folders "inbox,tasks,projects,templates"
```

**Skip folders for now:**

```powershell
node tools/vault.mjs "$env:USERPROFILE\Documents\opencode-vault" --name "My Vault" --skip-folders
```

```bash
node tools/vault.mjs ~/Documents/opencode-vault --name "My Vault" --skip-folders
```

- `--folders` accepts any comma-separated list of starter folders or your own names, for example `inbox,ideas,clients`.
- `all` creates every starter folder.
- `--skip-folders` creates only the four root notes. You can add folders later with the `add` command below.
- If you omit both flags, the script creates all starter folders.
- The script is safe to run again. It creates only what is missing and never overwrites existing notes.

## 2. Open it in Obsidian

1. Open Obsidian.
2. Choose **Open folder as vault**.
3. Select the folder created above, for example `Documents\opencode-vault` on Windows or `~/Documents/opencode-vault` on macOS/Linux.
4. Open `README.md` and `vault-index.md` to confirm the notes and only the folders you chose are visible.

Do not create a second vault inside an existing one. Keep one vault per person unless you have a clear reason to split it.

## 3. Connect the vault to OpenCode Brain

For a new vault, `tools/vault.mjs` fills `VAULT.md` automatically when the file is missing or still the template. It sets the vault root, the folder map, access and version-control defaults. Check it:

```md
## Location

- Vault root: `C:\Users\<you>\Documents\opencode-vault`
- Access: READ-WRITE for correctly routed notes; append rather than overwrite existing content.
- Version control: NONE
```

If `VAULT.md` already points to a different vault, the script does not overwrite it. Update the file yourself or ask the agent to switch the vault map.

Restart OpenCode, then verify in a new session:

> Read VAULT.md and tell me where my vault is and what folders it contains.

The answer should come from `VAULT.md` and the vault on disk, not from the project repository.

## 4. Add folders later

You can ask the agent in any session:

> Create a folder called `ideas` in my vault for product ideas and update my vault map.

Or from `opencode-brain`, run:

```powershell
node tools/vault.mjs add "$env:USERPROFILE\Documents\opencode-vault" ideas --description "Product ideas"
```

```bash
node tools/vault.mjs add ~/Documents/opencode-vault ideas --description "Product ideas"
```

You can use a starter folder name too, for example `tasks`, to add its starter notes later:

```bash
node tools/vault.mjs add ~/Documents/opencode-vault tasks
```

When the agent handles a folder request, it must:

1. Read `VAULT.md` to find the vault root.
2. Run `node tools/vault.mjs add <vault-dir> <folder> --description "..."` from `opencode-brain`.
3. Verify that the folder exists, that `vault-index.md` in the vault lists it, and that `VAULT.md` in the brain lists it.
4. Report the folder path and both updated maps.

The `add` command:

- creates the folder (including nested paths such as `clients/acme`);
- copies matching starter notes from `vault-template/` when the folder is a starter folder, or writes a small `README.md` for a custom folder;
- adds or updates the folder row and routing line in `vault-index.md`;
- adds or updates the folder row and routing line in `VAULT.md`;
- removes the "no folders yet" placeholder after the first folder is added;
- never overwrites existing notes.

If `VAULT.md` points to another vault, the command updates only the vault's `vault-index.md` and prints a note that the brain map was not changed.

## 5. Daily workflow

1. **Start of a task:** OpenCode reads `VAULT.md`, then only the vault files the task needs.
2. **Research:** save links and findings under `research/<topic>/`.
3. **Meetings:** save the cleaned note under `docs/meetings/YYYY-MM-DD-topic.md`; put decisions and action items in it, then update `tasks/todo-list.md`.
4. **Client work:** save client records under `clients/<client>/`.
5. **End of a significant session:** add a new block at the top of `memory.md` with what changed, decisions, files changed, next step and blockers.
6. **Unclear notes:** drop them in `inbox/`, then sort them later.

Rules that keep the system useful:

- Write durable notes to the vault, not to the chat and not to project repos.
- Update the existing note; do not create a second copy with a similar name.
- Never store passwords, API keys or private keys in the vault.
- Keep `.obsidian/` out of Git; it contains app settings and workspace state.
- Do not commit, push or discard vault changes without explicit approval.
- If you create a folder, update both maps; never leave the directory missing from `vault-index.md` or `VAULT.md`.

## 6. Back it up

The vault is plain Markdown, so it is easy to back up:

- Keep it in OneDrive, Google Drive, Dropbox, iCloud Drive or Syncthing, or
- Use a private Git repository.

If you use Git, commit notes only. The generated `.gitignore` excludes `.obsidian/`, `.trash/` and `secrets/`. Check `git status` before every commit and never push a public copy of a vault containing client or personal data.

## Install with an AI agent

If you use [`prompt.md`](prompt.md), the agent asks whether you already have an Obsidian vault or want a new one, then asks for the vault location. For a new vault it also asks which folders you want (or whether to skip them), runs `tools/vault.mjs` with that answer, opens the folder in Obsidian, fills in `VAULT.md` and verifies the connection.

## Troubleshooting

- **Obsidian does not show the folders:** confirm you opened the parent folder as a vault, not a single note.
- **Your chosen folder is missing:** run the `add` command for that folder; it copies the starter notes and updates both maps.
- **OpenCode does not see the vault:** confirm `VAULT.md` exists in `opencode-brain`, has an absolute path, and the OpenCode config loads `AGENTS.md` from that same directory.
- **The brain map lists a folder that is not on disk:** trust the disk and run the `add` command or update `VAULT.md` to match the real folder.
- **Two vaults look different:** compare `vault-index.md` with the real folders. Trust the files on disk; update the index to match.
- **You already have a vault:** do not run the scaffold over it unless you want the missing starter files added. The script keeps existing files, but back up first.
