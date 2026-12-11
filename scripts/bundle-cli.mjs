// @nofly/agent (https://github.com/nofly-org/agent), pinned in this
// node_modules, so the bundled CLI is always a real published version.
// To ship a newer CLI: bump @nofly/agent in package.json (or
// `npm install @nofly/agent@latest`), then repackage/republish the extension.
// Run automatically by `vscode:prepublish` (see package.json).
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { existsSync, mkdirSync, copyFileSync, rmSync, readFileSync, statSync, readdirSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const extRoot = join(here, '..');
const cliDst = join(extRoot, 'cli');

// Resolve the installed CLI package directory via its package.json.
const require = createRequire(import.meta.url);
const PACKAGES = ['@nofly/agent'];
let cliSrc;
let cliName;
for (const name of PACKAGES) {
  try {
    cliSrc = dirname(require.resolve(`${name}/package.json`));
    cliName = name;
    break;
  } catch {
  }
}
if (!cliSrc) {
  console.error('[bundle-cli] @nofly/agent is not installed. Run `npm install` first.');
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(cliSrc, 'package.json'), 'utf8'));
// need at runtime; nofly.mjs + its sibling .mjs modules are what actually run.
// runtime module - e.g. ai-usage.mjs, imported by discovery.mjs - ships
// package.json is REQUIRED at runtime, not just metadata: nofly.mjs reads its
const published = Array.isArray(pkg.files) ? pkg.files : [];
const FILES = [
  ...published.filter((f) => f.endsWith('.mjs') || f === 'LICENSE' || f === 'NOTICE' || (existsSync(join(cliSrc, f)) && statSync(join(cliSrc, f)).isDirectory())),
  'package.json',
];

if (!['nofly.mjs', 'shomra.mjs'].some((entry) => existsSync(join(cliSrc, entry)))) {
  console.error(`[bundle-cli] nofly.mjs not found in ${cliSrc}.`);
  process.exit(1);
}

rmSync(cliDst, { recursive: true, force: true });
mkdirSync(cliDst, { recursive: true });

let n = 0;
const copyEntry = (from, to) => {
  if (statSync(from).isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const child of readdirSync(from)) copyEntry(join(from, child), join(to, child));
    return;
  }
  if (!from.endsWith('.mjs') && !from.endsWith('.json') && to !== join(cliDst, 'LICENSE') && to !== join(cliDst, 'NOTICE')) return;
  copyFileSync(from, to);
  n++;
};
for (const f of FILES) {
  const from = join(cliSrc, f);
  if (!existsSync(from)) {
    console.error(`[bundle-cli] missing expected CLI file: ${f}`);
    process.exit(1);
  }
  copyEntry(from, join(cliDst, f));
}
console.log(`[bundle-cli] bundled ${cliName}@${pkg.version} (${n} files) into cli/`);
