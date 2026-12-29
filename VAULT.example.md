# Vault

Optional. Use this file if you keep a separate Obsidian vault for personal, client or research notes. Create one with `node tools/vault.mjs <path>` (see `VAULT-SETUP.md`) or point at an existing vault. Delete this file if you do not use a vault.

Its purpose is to tell the agent what exists in the vault and when to look there, so the brain does not duplicate records that already live elsewhere.

## Location

- Vault root: `<ABSOLUTE PATH>`
- Access: `<READ-ONLY / READ-WRITE>`
- Version control: `<GIT / NONE>`
- Obsidian settings: do not edit or commit `.obsidian/` unless the user explicitly asks.

## Startup map

Before working in the vault, read in this order:

1. `vault-index.md`
2. `memory.md` (check the newest session and its `Next:` line)
3. The specific note or folder the task needs

## Map

| Area | Path | Contents |
|---|---|---|
| Inbox | `inbox/` | Quick captures and unsorted notes |
| Projects | `projects/` | Project briefs, plans and decisions |
| Clients | `clients/` | Client records and history |
| Research | `research/` | Links, articles and topic notes |
| Meetings | `docs/meetings/` | Cleaned meeting notes and action items |
| Tasks | `tasks/todo-list.md` | Cross-project task tracker |
| Templates | `templates/` | Reusable note formats |
| Archive | `archive/` | Finished or inactive material |
| Session history | `memory.md` | Newest session first |

## Routing rules

- When the user asks about `<TOPIC>`, read `<PATH>`.
- When the user asks to create or add a vault folder, run `node tools/vault.mjs add <vault-dir> <folder> --description "..."` from `opencode-brain`; it creates the folder and updates both `vault-index.md` and this map. Never create the folder without updating both.
- Store client work under `clients/<client>/`, research under `research/<topic>/`, and meeting notes under `docs/meetings/`.
- After a significant session, add a block to `memory.md` with what changed, files changed, next step and blockers.
- Move meeting action items into `tasks/todo-list.md`; keep one row per task.
- Summarise and point. Do not copy vault records into this brain or a project repository.
- Trust the files on disk over stale indexes and verify a destination exists before writing.
- Never read or print the contents of a secrets directory. Reference the path only.

## Hard rules

- `<WHETHER GIT WRITES ARE ALLOWED, AND WHEN>`
- `<ANYTHING THE AGENT MUST NOT MODIFY IN THE VAULT>`
- Never store API keys, tokens, passwords or private keys in the vault.

## Known inconsistencies

- `<DUPLICATES, STALE PATHS, OR CONFLICTING RECORDS THE AGENT SHOULD KNOW ABOUT>`
