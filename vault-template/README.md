# {{NAME}}

Personal Obsidian vault connected to OpenCode Brain.

## Start here

1. Read `vault-index.md` for the folders in this vault.
2. Check `memory.md` for the latest session.
3. Open only the folder you need.

## Folders

See `vault-index.md` for the folders in this vault and what belongs in each one.

## Rules

- Store durable notes here, not in project repositories.
- One note per topic. Link related notes with `[[note-name]]`.
- Never store passwords, API keys or private keys in the vault.
- Keep `.obsidian/` out of Git.
- Capture sessions in `memory.md`; keep the newest entry at the top.

## Add a folder later

Ask your agent:

> Create a folder called `ideas` in my vault for product ideas and update my vault map.

Or run this from `opencode-brain`:

```bash
node tools/vault.mjs add <vault-dir> <folder> --description "what goes here"
```

The `add` command creates the folder, copies any matching starter notes, and updates both `vault-index.md` here and `VAULT.md` in the brain. It never overwrites existing notes.
