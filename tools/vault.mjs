#!/usr/bin/env node
// Create or extend an Obsidian vault connected to OpenCode Brain.
// Idempotent: existing folders and files are never overwritten.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const brainRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const templateRoot = join(brainRoot, 'vault-template');

const CATALOG = [
  {
    path: 'inbox',
    area: 'Inbox',
    desc: 'Quick captures and unsorted notes',
    routing: 'Drop quick or unclear captures in `inbox/`; sort them into a real folder later.',
  },
  {
    path: 'tasks',
    area: 'Tasks',
    desc: 'Cross-project task tracker',
    routing: 'Track open and completed work in `tasks/todo-list.md`; keep one row per task.',
  },
  {
    path: 'projects',
    area: 'Projects',
    desc: 'Project briefs, plans and decisions',
    routing: 'Store project briefs, plans and decisions under `projects/`.',
  },
  {
    path: 'clients',
    area: 'Clients',
    desc: 'Client records and history',
    routing: 'Store client records and history under `clients/<client>/`.',
  },
  {
    path: 'research',
    area: 'Research',
    desc: 'Links, articles and topic notes',
    routing: 'Store links, articles and research notes under `research/<topic>/`.',
  },
  {
    path: 'docs/meetings',
    area: 'Meetings',
    desc: 'Cleaned meeting notes and action items',
    routing: 'Store cleaned meeting notes under `docs/meetings/`, then update `tasks/todo-list.md` if tasks changed.',
  },
  {
    path: 'templates',
    area: 'Templates',
    desc: 'Reusable note formats',
    routing: 'Copy reusable note formats from `templates/` when creating a new note.',
  },
  {
    path: 'archive',
    area: 'Archive',
    desc: 'Finished or inactive material',
    routing: 'Move finished or inactive notes to `archive/` instead of deleting them.',
  },
];

const BASE_ROWS = [
  { area: 'Vault home', path: 'README.md', desc: 'Start here', folder: false },
  { area: 'Session history', path: 'memory.md', desc: 'Newest session first', folder: false },
];

const BASE_ROUTING = [
  '- Read `vault-index.md` first, then `memory.md` for the latest session.',
  '- Trust the files on disk over stale indexes; verify a destination exists before writing.',
  '- After a significant session, add a new block at the top of `memory.md`; update `tasks/todo-list.md` when the Tasks folder exists.',
  '- Never store passwords, API keys or private keys in the vault.',
  '- To add a folder later, ask the agent to create it and update the vault map, or run `node tools/vault.mjs add <vault-dir> <folder> --description "..."`; both `vault-index.md` and `VAULT.md` must list it.',
];

const EMPTY_FOLDERS_NOTE = /^- No folders chosen yet\..*(?:\r?\n)?/m;

function help() {
  console.log(`Usage:
  node tools/vault.mjs <vault-dir> [--name "My Vault"] [--folders "inbox,tasks"] [--skip-folders]
  node tools/vault.mjs add <vault-dir> <folder> [--description "what goes here"] [--label "Area name"]

Starter folders:
  inbox, tasks, projects, clients, research, docs/meetings, templates, archive

Create:
  --folders takes a comma-separated list of starter or custom folders.
  --skip-folders creates the vault root notes only; add folders later with the add command.
  If neither flag is given, all starter folders are created.

Add a folder later:
  Creates the folder, copies any matching starter notes, then updates vault-index.md and VAULT.md.
  Existing files are never overwritten.

Examples:
  node tools/vault.mjs "%USERPROFILE%/Documents/opencode-vault" --name "My Vault" --folders "inbox,tasks,projects"
  node tools/vault.mjs "%USERPROFILE%/Documents/opencode-vault" --name "My Vault" --skip-folders
  node tools/vault.mjs add "%USERPROFILE%/Documents/opencode-vault" ideas --description "Product ideas"
  node tools/vault.mjs add "%USERPROFILE%/Documents/opencode-vault" tasks`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function toPosix(path) {
  return path.replace(/\\/g, '/');
}

function readText(path) {
  const raw = readFileSync(path, 'utf8');
  return raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
}

function isPlaceholder(value) {
  return !value || /[<>]/.test(value);
}

function samePath(a, b) {
  const left = resolve(a);
  const right = resolve(b);
  if (process.platform === 'win32') return left.toLowerCase() === right.toLowerCase();
  return left === right;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeFolder(raw) {
  const original = String(raw ?? '').trim().replace(/\\/g, '/');
  if (!original) fail('folder path is empty');
  if (isAbsolute(original) || /^[A-Za-z]:/.test(original) || original.startsWith('/')) {
    fail(`folder must be relative to the vault: ${raw}`);
  }
  const folder = original.replace(/^\.\//, '').replace(/\/+$/, '');
  if (!folder || folder === '.') fail('folder path is empty');
  const segments = folder.split('/');
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    fail(`invalid folder path: ${raw}`);
  }
  const lower = folder.toLowerCase();
  if (
    lower === '.obsidian' || lower.startsWith('.obsidian/')
    || lower === '.git' || lower.startsWith('.git/')
    || lower === '.trash' || lower.startsWith('.trash/')
  ) {
    fail(`reserved folder: ${folder}`);
  }
  return folder;
}

function customItem(folder, description, label) {
  const desc = (description || `Notes and files for \`${folder}/\``).trim();
  const leaf = basename(folder).replace(/[-_]+/g, ' ').trim();
  const area = (label || leaf.replace(/\b\w/g, (char) => char.toUpperCase()) || 'Notes').trim();
  return {
    path: folder,
    area,
    desc,
    routing: `Use \`${folder}/\` - ${desc}`,
    folder: true,
  };
}

function resolveItems(names) {
  const items = [];
  const seen = new Set();
  for (const raw of names) {
    const folder = normalizeFolder(raw);
    if (seen.has(folder)) continue;
    seen.add(folder);
    const starter = CATALOG.find((entry) => entry.path === folder);
    items.push(starter ? { ...starter, folder: true } : customItem(folder));
  }
  return items;
}

function splitFolderList(value) {
  const parts = value.split(/[,\n;]+/).map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return [];
  if (parts.length === 1) {
    const key = parts[0].toLowerCase();
    if (key === 'all') return CATALOG.map((entry) => entry.path);
    if (key === 'skip' || key === 'none') return [];
  }
  return parts;
}

function mapRow(item) {
  const display = item.folder ? `\`${item.path}/\`` : `\`${item.path}\``;
  return `| ${item.area} | ${display} | ${item.desc} |`;
}

function routingLines(selected) {
  const lines = [...BASE_ROUTING, ...selected.map((item) => `- ${item.routing}`)];
  if (!selected.length) {
    lines.push('- No folders chosen yet. Add one later with `node tools/vault.mjs add <vault-dir> <folder> --description "..."`; the command updates `vault-index.md` and `VAULT.md`.');
  }
  return lines;
}

function renderTemplate(text, values) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (match, key) => (
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
  ));
}

function copyMissing(src, dest, vaultRoot) {
  let created = 0;
  if (!existsSync(dest)) mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const source = join(src, entry.name);
    const target = join(dest, entry.name);
    if (entry.isDirectory()) {
      created += copyMissing(source, target, vaultRoot);
    } else if (!existsSync(target)) {
      copyFileSync(source, target);
      console.log(`created  ${toPosix(relative(vaultRoot, target))}`);
      created += 1;
    }
  }
  return created;
}

function ensureFolder(root, item) {
  const folderPath = resolve(root, item.path);
  const existed = existsSync(folderPath);
  mkdirSync(folderPath, { recursive: true });
  console.log(`${existed ? 'kept    ' : 'created '} ${item.path}/`);
  let created = existed ? 0 : 1;

  const src = join(templateRoot, item.path);
  if (existsSync(src) && statSync(src).isDirectory()) {
    created += copyMissing(src, folderPath, root);
  } else {
    const readme = join(folderPath, 'README.md');
    if (!existsSync(readme)) {
      writeFileSync(readme, `# ${item.area}\n\n${item.desc}\n`, 'utf8');
      console.log(`created  ${item.path}/README.md`);
      created += 1;
    }
  }
  return { created, existed };
}

function writeRootFile(root, name, content) {
  const target = resolve(root, name);
  if (existsSync(target)) {
    console.log(`kept     ${name}`);
    return 0;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content, 'utf8');
  console.log(`created  ${name}`);
  return 1;
}

function templateFile(relativePath) {
  return readText(join(templateRoot, relativePath));
}

function tableBounds(lines) {
  const start = lines.findIndex((line) => /^\|\s*Area\s*\|/.test(line));
  if (start < 0 || start + 2 > lines.length) return null;
  let end = start + 2;
  while (end < lines.length && lines[end].startsWith('|')) end += 1;
  return { start, end };
}

function replaceMapRows(text, items) {
  const lines = text.split('\n');
  const bounds = tableBounds(lines);
  if (!bounds) return text;
  lines.splice(bounds.start + 2, bounds.end - (bounds.start + 2), ...items.map(mapRow));
  return lines.join('\n');
}

function upsertMapRow(text, item) {
  const lines = text.split('\n');
  const bounds = tableBounds(lines);
  if (!bounds) return text;
  const wanted = item.path.replace(/\/+$/, '');
  for (let index = bounds.start + 2; index < bounds.end; index += 1) {
    const cells = lines[index].split('|');
    const cell = (cells[2] || '').trim().replace(/^`|`$/g, '').replace(/\/+$/, '');
    if (cell === wanted) {
      lines[index] = mapRow(item);
      return lines.join('\n');
    }
  }
  lines.splice(bounds.end, 0, mapRow(item));
  return lines.join('\n');
}

function replaceRouting(text, linesToAdd) {
  const lines = text.split('\n');
  const heading = lines.findIndex((line) => /^## Routing( rules)?\s*$/.test(line));
  if (heading < 0) return text;
  let end = lines.findIndex((line, index) => index > heading && /^## /.test(line));
  if (end < 0) end = lines.length;
  lines.splice(heading + 1, end - (heading + 1), '', ...linesToAdd, '');
  return lines.join('\n');
}

function ensureRouting(text, bullet) {
  const lines = text.split('\n');
  if (lines.includes(bullet)) return text;
  const heading = lines.findIndex((line) => /^## Routing( rules)?\s*$/.test(line));
  if (heading < 0) return text;
  let end = lines.findIndex((line, index) => index > heading && /^## /.test(line));
  if (end < 0) end = lines.length;
  let insertAt = end;
  while (insertAt > heading + 1 && lines[insertAt - 1].trim() === '') insertAt -= 1;
  lines.splice(insertAt, 0, bullet);
  return lines.join('\n');
}

function vaultRootFromMap(text) {
  const match = text.match(/^- Vault root:\s*`([^`]+)`/m);
  return match ? match[1].trim() : '';
}

function setLocation(text, root) {
  let out = text;
  if (/^- Vault root:.*$/m.test(out)) {
    out = out.replace(/^- Vault root:.*$/m, `- Vault root: \`${root}\``);
  } else if (/^## Location\s*$/m.test(out)) {
    out = out.replace(/^## Location\s*$/m, `## Location\n\n- Vault root: \`${root}\``);
  } else {
    out = `# Vault\n\n## Location\n\n- Vault root: \`${root}\`\n\n${out.replace(/^# Vault\s*\n+/, '')}`;
  }
  return out
    .replace(/^- Access:.*$/m, '- Access: READ-WRITE for correctly routed notes; append rather than overwrite existing content.')
    .replace(/^- Version control:.*$/m, '- Version control: NONE');
}

function fillHardRulePlaceholders(text) {
  return text
    .replace('- `<WHETHER GIT WRITES ARE ALLOWED, AND WHEN>`', '- Do not commit, push or discard vault changes without explicit approval.')
    .replace('- `<ANYTHING THE AGENT MUST NOT MODIFY IN THE VAULT>`', '- Do not edit or commit `.obsidian/`; never overwrite existing notes.')
    .replace('- `<DUPLICATES, STALE PATHS, OR CONFLICTING RECORDS THE AGENT SHOULD KNOW ABOUT>`', '- None known.');
}

function updateBrainOnInit(root, selected) {
  const mapPath = join(brainRoot, 'VAULT.md');
  const examplePath = join(brainRoot, 'VAULT.example.md');
  let text;
  if (existsSync(mapPath)) text = readText(mapPath);
  else if (existsSync(examplePath)) text = readText(examplePath);
  else {
    console.log('note: no VAULT.md or VAULT.example.md found; brain map not updated');
    return;
  }

  const current = vaultRootFromMap(text);
  if (current && !isPlaceholder(current) && !samePath(current, root)) {
    console.log(`note: VAULT.md points to another vault (${current}); not changed`);
    return;
  }

  const items = [...BASE_ROWS, ...selected];
  let next;
  if (isPlaceholder(current)) {
    next = setLocation(text, root);
    next = replaceMapRows(next, items);
    next = replaceRouting(next, routingLines(selected));
    next = fillHardRulePlaceholders(next);
  } else {
    next = text;
    for (const item of items) next = upsertMapRow(next, item);
    for (const line of routingLines(selected)) next = ensureRouting(next, line);
  }

  if (next !== text || !existsSync(mapPath)) {
    writeFileSync(mapPath, next.endsWith('\n') ? next : `${next}\n`, 'utf8');
    console.log('updated  VAULT.md (brain map)');
  } else {
    console.log('kept     VAULT.md (brain map)');
  }
}

function createIndexText(items) {
  return renderTemplate(templateFile('vault-index.md'), {
    INDEX_ROWS: items.map(mapRow).join('\n'),
    ROUTING: routingLines(items.filter((item) => item.folder)).join('\n'),
  });
}

function removeEmptyFoldersNote(text) {
  return text.replace(EMPTY_FOLDERS_NOTE, '');
}

function updateIndexOnAdd(root, item) {
  const indexPath = resolve(root, 'vault-index.md');
  if (!existsSync(indexPath)) {
    const items = [...BASE_ROWS, item];
    writeFileSync(indexPath, createIndexText(items), 'utf8');
    console.log('created  vault-index.md');
    return;
  }
  const text = readText(indexPath);
  let next = upsertMapRow(text, item);
  next = removeEmptyFoldersNote(next);
  next = ensureRouting(next, `- ${item.routing}`);
  if (next === text) {
    console.log('kept     vault-index.md');
  } else {
    writeFileSync(indexPath, next.endsWith('\n') ? next : `${next}\n`, 'utf8');
    console.log('updated  vault-index.md');
  }
}

function updateBrainOnAdd(root, item) {
  const mapPath = join(brainRoot, 'VAULT.md');
  if (!existsSync(mapPath)) {
    console.log('note: VAULT.md not found; brain map not updated');
    return;
  }
  const text = readText(mapPath);
  const current = vaultRootFromMap(text);
  if (isPlaceholder(current)) {
    console.log('note: VAULT.md has no real vault path yet; brain map not updated');
    return;
  }
  if (!samePath(current, root)) {
    console.log(`note: VAULT.md points to another vault (${current}); not changed`);
    return;
  }
  let next = upsertMapRow(text, item);
  next = removeEmptyFoldersNote(next);
  next = ensureRouting(next, `- ${item.routing}`);
  if (next === text) {
    console.log('kept     VAULT.md (brain map)');
  } else {
    writeFileSync(mapPath, next.endsWith('\n') ? next : `${next}\n`, 'utf8');
    console.log('updated  VAULT.md (brain map)');
  }
}

function initCommand(args) {
  let target = '';
  let name = '';
  let folderValue = null;
  let skip = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--name') name = args[(index += 1)] ?? '';
    else if (arg === '--folders') folderValue = args[(index += 1)] ?? '';
    else if (arg === '--skip-folders') skip = true;
    else if (arg.startsWith('--')) fail(`unknown option: ${arg}`);
    else if (!target) target = arg;
    else fail(`unexpected argument: ${arg}`);
  }

  if (!target) {
    help();
    process.exit(1);
  }
  if (skip && folderValue !== null) fail('use either --folders or --skip-folders, not both');

  const root = resolve(target);
  if (existsSync(root) && !statSync(root).isDirectory()) fail(`not a directory: ${root}`);

  const folderNames = skip
    ? []
    : folderValue === null
      ? CATALOG.map((entry) => entry.path)
      : splitFolderList(folderValue);
  const selected = resolveItems(folderNames);
  const vaultName = (name || basename(root) || 'OpenCode Vault').replace(/\s+/g, ' ').trim();
  const date = today();

  const values = {
    NAME: vaultName,
    DATE: date,
    FOLDER_SUMMARY: selected.length ? selected.map((item) => `\`${item.path}/\``).join(', ') : 'none yet (skipped)',
    INDEX_ROWS: [...BASE_ROWS, ...selected].map(mapRow).join('\n'),
    ROUTING: routingLines(selected).join('\n'),
    NEXT: selected.length
      ? 'Open this folder as a vault in Obsidian and use the folders above.'
      : 'Open this folder as a vault in Obsidian. Add folders later with `node tools/vault.mjs add <vault-dir> <folder>` or by asking your agent.',
  };

  mkdirSync(root, { recursive: true });
  let created = 0;

  const rootFiles = {
    '.gitignore': templateFile('.gitignore'),
    'README.md': renderTemplate(templateFile('README.md'), values),
    'vault-index.md': renderTemplate(templateFile('vault-index.md'), values),
    'memory.md': renderTemplate(templateFile('memory.md'), values),
  };
  for (const [relativePath, content] of Object.entries(rootFiles)) {
    created += writeRootFile(root, relativePath, content);
  }

  for (const item of selected) {
    created += ensureFolder(root, item).created;
  }

  updateBrainOnInit(root, selected);

  console.log('');
  console.log(`Done. Vault ready at ${root} (${created} item(s) created).`);
  console.log('Folders:');
  if (selected.length) {
    for (const item of selected) console.log(`  - ${item.path}/`);
  } else {
    console.log('  (none yet; add later with the add command)');
  }
  console.log('Next:');
  console.log('  1. Install Obsidian from https://obsidian.md if it is not installed.');
  console.log('  2. In Obsidian choose "Open folder as vault" and select:');
  console.log(`     ${root}`);
  console.log('  3. Confirm VAULT.md in opencode-brain points to that path.');
  console.log('  4. Start a new OpenCode session and ask it to read VAULT.md.');
}

function addCommand(args) {
  const positional = [];
  let description = '';
  let label = '';

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--description') description = args[(index += 1)] ?? '';
    else if (arg === '--label') label = args[(index += 1)] ?? '';
    else if (arg.startsWith('--')) fail(`unknown option: ${arg}`);
    else positional.push(arg);
  }

  if (positional.length < 2) fail('usage: node tools/vault.mjs add <vault-dir> <folder> [--description "..."] [--label "Area name"]');
  if (positional.length > 2) fail(`unexpected argument: ${positional[2]}`);

  const root = resolve(positional[0]);
  if (!existsSync(root) || !statSync(root).isDirectory()) fail(`vault not found: ${root}`);
  const folder = normalizeFolder(positional[1]);
  const starter = CATALOG.find((entry) => entry.path === folder);
  let item;
  if (starter) {
    item = { ...starter, folder: true };
    if (description) {
      item.desc = description.trim();
      item.routing = `Use \`${folder}/\` - ${item.desc}`;
    }
    if (label) item.area = label.trim();
  } else {
    item = customItem(folder, description, label);
  }

  const { created: copied, existed } = ensureFolder(root, item);

  updateIndexOnAdd(root, item);
  updateBrainOnAdd(root, item);

  console.log('');
  console.log(`Done. ${existed ? 'Updated' : 'Added'} ${folder}/ (${copied} starter file(s) created).`);
  console.log('Existing notes were not overwritten.');
}

function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
    help();
    process.exit(argv.length ? 0 : 1);
  }
  try {
    if (argv[0] === 'add') addCommand(argv.slice(1));
    else initCommand(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
