# Install OpenCode Brain with an AI agent

Paste this file into an agent that can run shell commands and edit files: Claude Code, Codex, Cursor, Gemini CLI, Aider, or OpenCode itself. The agent will set the brain up on this machine, personalize it by interviewing you, and verify that a new session loads it.

Work through the steps in order. Do not skip the verification step.

## Step 0 - Detect the operating system

Run the platform check before anything else:

- Windows (PowerShell): `$PSVersionTable.PSVersion` and `$env:OS`
- macOS or Linux: `uname -s`

Use the path and command style that matches the result for the rest of this file.

## Step 1 - Choose the install directory

Ask the user where the brain should live. Default:

- Windows: `%USERPROFILE%\opencode-brain`
- macOS / Linux: `~/opencode-brain`

Use an absolute path with no spaces. Confirm the directory does not already contain a brain. If it does, stop and ask whether to update it in place rather than overwrite.

## Step 2 - Clone the template

```bash
git clone https://github.com/Aniketsomkuwar/opencode-brain <install-dir>
```

If git is unavailable, download the repository zip and extract it to `<install-dir>`.

## Step 3 - Create the personal files

```bash
cd <install-dir>
node tools/init.mjs
```

This copies `*.example.md` to the real filenames only when they are missing, creates `journal/`, and writes `index.json`. It is safe to run twice.

Requires Node 18 or newer. If Node is missing, tell the user and stop; do not fake the scripts in another language.

## Step 4 - Interview the user

Ask these questions in one batch, not one at a time. Keep it short.

1. Name and preferred name.
2. Location and timezone or timezones. Ask which one is primary.
3. What they do, and the two or three projects that matter right now.
4. How they want the agent to communicate: language, tone, length, whether emoji are allowed.
5. Their machine and operating system, and any important paths or drives.
6. Hard rules: when the agent may commit or push, where secrets live, anything it must never touch.
7. Vault setup: ask whether they already have an Obsidian vault or want you to install Obsidian and create a new vault. Do not ask for the path yet; Step 5 handles the branch and location.
8. How replies should differ by surface: Telegram versus the CLI or TUI. Ask for length, formatting, and anything that annoys them on a phone.
9. Which workflows they repeat often enough to deserve a skill. Two or three is enough to start.

Then fill the files:

- `PROFILE.md` - identity, role, communication constraints, working preferences, hard rules.
- `CHANNELS.md` - how the user writes and how to reply on Telegram, CLI/TUI and voice. Record the differences, not a copy of the global rules.
- `SYSTEM.md` - machine, OS, paths, toolchain, running services.
- `PROJECTS.md` - one row per active project, with path, status and notes.
- `DECISIONS.md` - start with any decision the user states during the interview.
- `SKILLS.md` - one row per class of work. Seed it with the repeated workflows from question 9, or leave the example row and say so.
- `VAULT.md` - only if the user already has a vault. If they asked you to create one, fill it in Step 5. Otherwise delete the file and remove the `VAULT.md` line from the read order in `AGENTS.md`.

Delete every placeholder that does not apply. Empty sections are worse than absent ones.

## Step 5 - Set up the Obsidian vault end to end

Use the choice the user gave in Step 4. If they have not answered it yet, ask now and wait:

> Do you already have an Obsidian vault, or should I install Obsidian and create a new vault for you?

**If they already have a vault:**

1. Ask for the absolute path to the vault folder. Confirm it exists and looks like a vault (Markdown notes, optionally `.obsidian/`). If it does not exist, ask again.
2. Do not overwrite existing notes and do not edit or commit `.obsidian/`.
3. Check whether Obsidian is installed. If it is missing, ask whether they want it installed so they can open the vault. If yes, install it using the commands below.
4. Launch Obsidian (commands below). If the vault is not already listed, tell the user to choose **Open folder as vault** and select `<vault-dir>`.
5. Fill `VAULT.md` with the absolute vault path, access level and version-control choice. Continue to Step 6.

**If they want a new vault:**

1. Ask where the vault should be created. Suggested default:
   - Windows: `%USERPROFILE%\Documents\opencode-vault`
   - macOS / Linux: `~/Documents/opencode-vault`
   Use the user's exact path. Do not silently fall back to the default after they answer.
2. Ask which starter folders they want. Do not default silently. Show this list and ask them to reply with:
   - `all` for every starter folder, or
   - a comma-separated list such as `inbox, tasks, projects`, or
   - their own folder names, or
   - `skip` to create only the vault root notes and add folders later.

   Starter folders: `inbox`, `tasks`, `projects`, `clients`, `research`, `docs/meetings`, `templates`, `archive`.
3. Check whether Obsidian is installed. If it is missing, install it:
   - Windows: `winget install -e --id Obsidian.Obsidian`
   - macOS: `brew install --cask obsidian`
   - Linux: `snap install obsidian --classic`, or `flatpak install -y flathub md.obsidian.Obsidian`, or download from https://obsidian.md
   If the install needs elevation or a confirmation prompt, tell the user what to accept and wait for it to finish.
4. From `<install-dir>`, create the vault at the chosen path using the folder answer:
   - `all` or a list: `node tools/vault.mjs "<vault-dir>" --name "<vault-name>" --folders "<list>"`
   - `skip`: `node tools/vault.mjs "<vault-dir>" --name "<vault-name>" --skip-folders`

   The script copies the starter template from `vault-template/`, creates only the chosen folders, fills `VAULT.md` when it is missing or still a template, and is safe to run twice. It never overwrites existing files.
5. Launch Obsidian so the vault can be opened:
   - Windows: `Start-Process obsidian`
   - macOS: `open -a Obsidian`
   - Linux: `obsidian` if it is on `PATH`, otherwise launch it from the desktop menu

   If the environment supports Obsidian URIs, open the created vault directly. Otherwise leave Obsidian open at the vault picker and tell the user to choose **Open folder as vault** and select `<vault-dir>` — this is the only manual click that may remain. Do not stop before the vault exists and Obsidian is launched.
6. Confirm `VAULT.md` has the absolute vault path, the right folders, and access/version-control rules. If the script left any profile-specific placeholders, fill them using `VAULT-SETUP.md`.
7. Verify that the starter files for the chosen folders exist in `<vault-dir>`, that `vault-index.md` lists only the folders that exist, and that the path and map in `VAULT.md` match.

**Adding folders after installation (including when they skipped folders):**

When the user asks to create a folder in their vault, run from `<install-dir>`:

```bash
node tools/vault.mjs add "<vault-dir>" <folder> --description "what goes here" [--label "Area name"]
```

The command creates the folder, copies matching starter notes, and updates both `vault-index.md` in the vault and `VAULT.md` in the brain. Never create the folder without updating both maps. Tell the user they can ask later in any session:

> Create a folder called `ideas` in my vault for product ideas and update my vault map.

The agent should then run the `add` command above and verify that the folder exists and both `vault-index.md` and `VAULT.md` list it.

If the user does not want an Obsidian vault at all, delete `VAULT.md` and remove its line from the read order in `AGENTS.md`. Otherwise never leave this step half-finished: the vault must be created, connected to `VAULT.md`, and opened in Obsidian.

## Step 6 - Wire OpenCode

The brain only works if OpenCode loads `AGENTS.md` in every session. Add it to the `instructions` array in the OpenCode config:

- Windows: `%USERPROFILE%\.config\opencode\opencode.json`
- macOS / Linux: `~/.config/opencode/opencode.json`

If the file does not exist, create it:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": ["<install-dir>/AGENTS.md"]
}
```

If it exists, merge. Read it, keep every existing value, and append the new path to `instructions`. On Windows use forward slashes or escaped backslashes in the JSON string. Do not replace an existing `instructions` array, and do not touch any other key.

If the user runs a different agent, point that agent's instruction file at `<install-dir>/AGENTS.md` instead and note it in the final report.

## Step 7 - Verify

Open a new session and ask:

> Which files are you instructed to read first, and in what order?

The answer must come from `AGENTS.md`: `PROFILE.md`, then `CHANNELS.md`, then `SYSTEM.md`, then `VAULT.md` if present, then `PROJECTS.md`, `DECISIONS.md`, `SKILLS.md`, and the journal. Then ask it to state the user's preferred name, how it would reply differently on Telegram versus the CLI, and, if a vault exists, the vault root path from `VAULT.md`. If it cannot, the config path is wrong, `VAULT.md` is missing, or the session was not restarted.

## Step 8 - Report

Tell the user:

- Where the brain was installed.
- Which files were created and which are gitignored.
- Where the Obsidian vault was created or which existing vault was connected, the `VAULT.md` path that was set, and which folders were created or skipped.
- How to add a folder later: ask the agent, or run `node tools/vault.mjs add <vault-dir> <folder> --description "..."`; both `vault-index.md` and `VAULT.md` are updated.
- The exact config file that was edited.
- The verification result.
- That `PROFILE.md`, `CHANNELS.md`, `SYSTEM.md`, `PROJECTS.md`, `DECISIONS.md`, `SKILLS.md`, `skills/` and `journal/` are personal and must never be committed to a public repository.
- That the vault is personal, `.obsidian/` should stay out of Git, and secrets must never be stored in it.
- How to capture memory (`node tools/remember.mjs`), update the vault (`memory.md`, `tasks/todo-list.md`) and review or scaffold skills (`node tools/learn.mjs review`, `node tools/learn.mjs new <class>`).

## Hard rules

- Never copy the user's personal files into this repository or any other project repository.
- Never write API keys, tokens, passwords or private keys into the brain. Reference paths only.
- Never delete an existing `PROFILE.md`, `CHANNELS.md`, `SYSTEM.md`, `VAULT.md`, `PROJECTS.md`, `SKILLS.md`, vault note or journal entry. Merge and append.
- Do not claim success before Step 7 returns the expected answer.
