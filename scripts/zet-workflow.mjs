#!/usr/bin/env node
import {
  copyFileSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = process.env.ZET_WORKFLOW_ROOT
  ? resolve(process.env.ZET_WORKFLOW_ROOT)
  : resolve(__dirname, '..');
const appInfoPath = join(root, 'app_info.json');
const manifestPath = join(root, 'plugin-manifest.json');
const minimumZetVersion = '1.5.44';
const toolkitPackages = [
  '@zohosigma/zoho-extension-toolkit',
  'zoho-extension-toolkit',
];
const zetEnvironmentKeys = new Set([
  'ACCOUNTS_ADMIN_URL',
  'ACCOUNTS_AUTH_URL',
  'SIGMA_ADMIN_URL',
  'W_ZET_CLIENT_ID',
  'W_ZET_CLIENT_SECRET',
]);

loadZetEnvironment();

const commands = new Map([
  ['init', initializeSigma],
  ['run', () => checkedZetCommand({ before: ['run', 'build'], zet: ['run'] })],
  [
    'validate',
    () => checkedZetCommand({ before: ['run', 'check'], zet: ['validate'] }),
  ],
  ['pack', packWithoutLogin],
  ['push', pushToSigma],
  ['pull', pullFromSigma],
  ['cloud-run', () => linkedZetCommand(['cloud_run'])],
  ['cloud-stop', () => linkedZetCommand(['cloud_stop'])],
  ['login', () => runZet(['login', ...forwardedArgs])],
  ['whoami', () => runZet(['whoami', ...forwardedArgs])],
  ['workspaces', () => runZet(['list_workspace', ...forwardedArgs])],
  ['logout', () => runZet(['logout', ...forwardedArgs])],
]);

const [, , command, ...forwardedArgs] = process.argv;

function findEnvironmentRoot(startPath) {
  let currentPath = startPath;
  while (true) {
    if (existsSync(join(currentPath, '.env.example'))) return currentPath;
    const parentPath = dirname(currentPath);
    if (parentPath === currentPath) return startPath;
    currentPath = parentPath;
  }
}

function parseEnvironmentFile(filePath) {
  const values = new Map();
  for (const sourceLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = sourceLine.trim();
    if (!line || line.startsWith('#')) continue;

    const assignment = line.startsWith('export ') ? line.slice(7).trim() : line;
    const separator = assignment.indexOf('=');
    if (separator === -1) continue;

    const key = assignment.slice(0, separator).trim();
    if (!zetEnvironmentKeys.has(key)) continue;

    let value = assignment.slice(separator + 1).trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote)) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    values.set(key, value);
  }
  return values;
}

function loadZetEnvironment() {
  const inheritedKeys = new Set(Object.keys(process.env));
  const environmentRoot = findEnvironmentRoot(root);
  const directories = [...new Set([environmentRoot, root])];
  const candidates = directories.flatMap((directory) => [
    join(directory, '.env'),
    join(directory, '.env.local'),
  ]);
  if (process.env.ZET_ENV_FILE) {
    candidates.push(resolve(process.env.ZET_ENV_FILE));
  }

  const loadedFiles = [];
  for (const filePath of [...new Set(candidates)]) {
    if (!existsSync(filePath)) continue;
    let loaded = false;
    for (const [key, value] of parseEnvironmentFile(filePath)) {
      if (inheritedKeys.has(key)) continue;
      process.env[key] = value;
      loaded = true;
    }
    if (loaded) loadedFiles.push(filePath);
  }

  if (loadedFiles.length > 0) {
    console.log(`Loaded ZET environment from ${loadedFiles.join(', ')}`);
  }
}

async function run(commandName, args, options = {}) {
  await new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(commandName, args, {
      cwd: options.cwd ?? root,
      env: process.env,
      stdio: 'inherit',
    });

    child.once('error', (error) => {
      rejectPromise(
        new Error(
          error.code === 'ENOENT'
            ? `Could not run "${commandName}". Run npm install and try again.`
            : error.message,
        ),
      );
    });
    child.once('exit', (code, signal) => {
      if (signal) {
        rejectPromise(new Error(`${commandName} stopped after signal ${signal}.`));
      } else if (code !== 0) {
        rejectPromise(
          Object.assign(new Error(`${commandName} exited with code ${code}.`), {
            exitCode: code,
          }),
        );
      } else {
        resolvePromise();
      }
    });
  });
}

function zetExecutable() {
  if (process.env.ZET_BIN) return process.env.ZET_BIN;

  const executable = process.platform === 'win32' ? 'zet.cmd' : 'zet';
  const localZet = join(root, 'node_modules', '.bin', executable);
  if (!existsSync(localZet)) {
    throw new Error(
      'The project-local ZET CLI is not installed. Run npm install and try again.',
    );
  }
  return localZet;
}

function versionParts(version) {
  return String(version)
    .split('.')
    .slice(0, 3)
    .map((part) => Number.parseInt(part, 10) || 0);
}

function versionAtLeast(version, minimum) {
  const actual = versionParts(version);
  const required = versionParts(minimum);
  for (let index = 0; index < required.length; index += 1) {
    if (actual[index] > required[index]) return true;
    if (actual[index] < required[index]) return false;
  }
  return true;
}

function verifyZetVersion() {
  if (process.env.ZET_BIN) return;

  const packagePath = toolkitPackages
    .map((packageName) =>
      join(root, 'node_modules', ...packageName.split('/'), 'package.json'),
    )
    .find((candidate) => existsSync(candidate));
  if (!packagePath) {
    throw new Error(
      'Cannot inspect @zohosigma/zoho-extension-toolkit. Run npm install and try again.',
    );
  }

  const { version } = JSON.parse(readFileSync(packagePath, 'utf8'));
  if (!versionAtLeast(version, minimumZetVersion)) {
    throw new Error(
      `ZET ${version} is installed; this Backstage workflow requires the private ZET ${minimumZetVersion} or newer.`,
    );
  }
}

async function runZet(args, options) {
  verifyZetVersion();
  await run(zetExecutable(), args, options);
}

async function runNpm(args) {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  await run(npm, args);
}

// Mirrors `zet pack` for BACKSTAGE without the ZET CLI's login check: the same
// extension allow-list, folder-name rule, and size limit, zipping app/ and the
// manifest into dist/<project folder>.zip.
const PACK_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.svg', '.ico',
  '.css', '.woff', '.woff2', '.ttf', '.eot', '.webm',
  '.js', '.wasm',
  '.mp3', '.mp4',
  '.json', '.txt', '.md', '.xml',
  '.html',
]);
const PACK_FOLDER_NAME = /^[A-Za-z0-9_$-]*$/;
const PACK_MAX_BYTES = 20_000_000;

function packFiles(directory, files = [], skipped = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!PACK_FOLDER_NAME.test(entry.name)) {
        throw new Error(`Folder names may only use A-Z a-z 0-9 _ - $: ${relative(root, fullPath)}`);
      }
      packFiles(fullPath, files, skipped);
    } else {
      const extension = entry.name.startsWith('.') ? entry.name : extname(entry.name);
      (PACK_EXTENSIONS.has(extension) ? files : skipped).push(relative(root, fullPath));
    }
  }
  return { files, skipped };
}

function loadArchiver() {
  const toolkitRequire = createRequire(
    join(root, 'node_modules', ...toolkitPackages[0].split('/'), 'package.json'),
  );
  try {
    return toolkitRequire('archiver');
  } catch {
    throw new Error('Cannot load archiver from the ZET toolkit. Run npm install and try again.');
  }
}

async function packWithoutLogin() {
  await runNpm(['run', 'check']);

  const appDirectory = join(root, 'app');
  if (!existsSync(appDirectory) || readdirSync(appDirectory).length === 0) {
    throw new Error('app/ is missing or empty. Run npm run build and try again.');
  }
  const { files, skipped } = packFiles(appDirectory);
  skipped.forEach((file) => console.warn(`Skipped (unsupported file type): ${file}`));

  const archivePath = join(root, 'dist', `${basename(root).trim()}.zip`);
  mkdirSync(dirname(archivePath), { recursive: true });
  rmSync(archivePath, { force: true });

  const archiver = loadArchiver();
  const archive = archiver('zip');
  const output = createWriteStream(archivePath);
  const written = new Promise((resolvePromise, rejectPromise) => {
    output.once('close', resolvePromise);
    archive.once('error', rejectPromise);
  });
  archive.pipe(output);
  for (const file of files) {
    archive.file(join(root, file), { name: file.split(sep).join('/') });
  }
  archive.file(manifestPath, { name: 'plugin-manifest.json' });
  await archive.finalize();
  await written;

  const { size } = statSync(archivePath);
  if (size > PACK_MAX_BYTES) {
    rmSync(archivePath);
    throw new Error(`Package is ${size} bytes; the limit is ${PACK_MAX_BYTES} bytes.`);
  }
  console.log(`\n✓ Packed ${files.length + 1} files into ${relative(root, archivePath)}`);
}

function requireSigmaLink() {
  if (!existsSync(appInfoPath)) {
    throw new Error(
      'This project is not linked to Sigma. Run "npm run zet:init" first.',
    );
  }
}

async function checkedZetCommand({ before, zet }) {
  await runNpm(before);
  await runZet([...zet, ...forwardedArgs]);
}

async function linkedZetCommand(args) {
  requireSigmaLink();
  await runZet([...args, ...forwardedArgs]);
}

function findInitializedProject(tempRoot) {
  return readdirSync(tempRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(tempRoot, entry.name))
    .filter((projectPath) => existsSync(join(projectPath, 'app_info.json')));
}

async function initializeSigma() {
  if (existsSync(appInfoPath)) {
    throw new Error(
      'This project already has app_info.json and is linked to Sigma. Remove it explicitly before linking a different app.',
    );
  }

  const temporaryRoot = mkdtempSync(join(tmpdir(), 'backstage-zet-init-'));
  try {
    console.log(
      'Creating a BACKSTAGE extension in Sigma. Complete the ZET prompts; the generated scaffold will be discarded.',
    );
    await runZet(['init', ...forwardedArgs], { cwd: temporaryRoot });

    const projects = findInitializedProject(temporaryRoot);
    if (projects.length !== 1) {
      throw new Error(
        `Expected one initialized Sigma project, but found ${projects.length}. Ensure BACKSTAGE was selected and try again.`,
      );
    }

    const generatedManifest = join(projects[0], 'plugin-manifest.json');
    if (existsSync(generatedManifest)) {
      const { service } = JSON.parse(readFileSync(generatedManifest, 'utf8'));
      if (service !== 'BACKSTAGE') {
        throw new Error(
          `ZET initialized service "${service ?? 'unknown'}"; select BACKSTAGE to link this starter.`,
        );
      }
    }

    copyFileSync(join(projects[0], 'app_info.json'), appInfoPath);
    console.log('Sigma app linked. Run "npm run sigma:push" to publish this build.');
  } finally {
    rmSync(temporaryRoot, { force: true, recursive: true });
  }
}

async function pushToSigma() {
  requireSigmaLink();
  await runNpm(['run', 'check']);
  await runZet(['push', ...forwardedArgs]);
}

function requireCleanTrackedFiles() {
  const result = spawnSync('git', ['status', '--porcelain', '--untracked-files=no'], {
    cwd: root,
    encoding: 'utf8',
  });
  if (result.error?.code === 'ENOENT' || result.status === 128) {
    throw new Error('Sigma pull requires this project to be inside a Git repository.');
  }
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || 'Could not inspect the Git worktree.');
  }
  if (result.stdout.trim()) {
    throw new Error(
      'Sigma pull requires a clean tracked worktree. Commit or stash local changes first.',
    );
  }
}

async function pullFromSigma() {
  requireSigmaLink();
  requireCleanTrackedFiles();

  const temporaryRoot = mkdtempSync(join(tmpdir(), 'backstage-zet-pull-'));
  const manifestBackup = join(temporaryRoot, 'plugin-manifest.json');
  copyFileSync(manifestPath, manifestBackup);

  try {
    await runZet(['pull', ...forwardedArgs]);

    const snapshotDirectory = join(root, 'dist', 'sigma-pull');
    mkdirSync(snapshotDirectory, { recursive: true });
    if (existsSync(manifestPath)) {
      copyFileSync(manifestPath, join(snapshotDirectory, 'plugin-manifest.json'));
    }
  } finally {
    copyFileSync(manifestBackup, manifestPath);
    rmSync(temporaryRoot, { force: true, recursive: true });
  }

  console.log(
    'Sigma files pulled into ignored app/. The cloud manifest snapshot is in dist/sigma-pull/; React sources were not changed.',
  );
}

function printHelp() {
  console.log(`Usage: npm run zet:<command> -- [ZET options]

Project lifecycle:
  init          Create a BACKSTAGE app in Sigma and link this starter
  run           Build, then start the ZET local server
  validate      Run project checks, then ZET validation
  pack          Run project checks, then create dist/*.zip (no ZET login)

Sigma synchronization:
  push          Build/check and push to the linked Sigma app
  pull          Pull cloud output while preserving the local manifest
  cloud-run     Start cloud testing for the linked app
  cloud-stop    Stop cloud testing
  login         Authenticate ZET
  whoami        Show the active account and workspace
  workspaces    List or switch Sigma workspaces
  logout        End the ZET session`);
}

async function main() {
  if (!command || command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  const handler = commands.get(command);
  if (!handler) {
    printHelp();
    throw new Error(`Unknown workflow command "${command}".`);
  }
  await handler();
}

main().catch((error) => {
  console.error(`\nZET workflow failed: ${error.message}`);
  process.exitCode = error.exitCode || 1;
});
