// ============================================
// JoogadTools — static regression smoke test (no dependencies)
//
//   node tests/smoke.mjs
//
// Checks every page and script in the repo for the classes of defect fixed
// in the 2026-12-17 audit, so they cannot quietly come back:
//   TEST-001  every .js file parses (node --check)
//   TEST-002  every local href/src in every .html file resolves to a file
//   TEST-003  every JSON-LD block is valid JSON
//   TEST-004  every public page has exactly one <h1>
//   TEST-005  no <meta> CSP carries frame-ancestors (ignored there; console error)
//   TEST-006  every var(--x) without a fallback refers to a defined property
//   TEST-007  no page loads site CSS/JS from the absolute production URL
//   TEST-008  every page with a <meta> CSP has no inline <script> it would block
//
// Exit code 0 = all pass, 1 = at least one failure.
// ============================================
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Work in progress that is not linked from the site yet; skipped on purpose.
const SKIP_DIRS = new Set(['.git', 'node_modules', 'tests']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

const files = walk(ROOT);
const rel = (p) => relative(ROOT, p).split(sep).join('/');
const html = files.filter(f => f.endsWith('.html'));
const js = files.filter(f => f.endsWith('.js'));
const css = files.filter(f => f.endsWith('.css'));
const results = [];
const check = (id, name, failures) => results.push({ id, name, failures });

// TEST-001
{
  const f = [];
  for (const file of js) {
    try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
    catch (e) { f.push(`${rel(file)}: ${String(e.stderr).split('\n').find(Boolean)}`); }
  }
  check('TEST-001', `JS syntax (${js.length} files)`, f);
}

// Light HTML attribute extraction — enough for static pages, no DOM needed.
const attrRe = /\s(?:href|src)\s*=\s*"([^"]*)"/gi;
const isExternal = (u) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u) || u === '' || u.includes('${');

// TEST-002
{
  const f = [];
  for (const file of html) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(attrRe)) {
      const url = m[1];
      if (isExternal(url)) continue;
      const clean = decodeURI(url.split('#')[0].split('?')[0]);
      if (!clean) continue;
      let target = clean.startsWith('/') ? join(ROOT, clean) : join(dirname(file), clean);
      if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
      if (!existsSync(target)) f.push(`${rel(file)} -> ${url}`);
    }
  }
  check('TEST-002', 'Local links and assets resolve', f);
}

// TEST-003, TEST-004, TEST-005, TEST-007, TEST-008
{
  const ld = [], h1 = [], fa = [], abs = [], inl = [];
  for (const file of html) {
    const text = readFileSync(file, 'utf8');
    const name = rel(file);
    for (const m of text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
      try { JSON.parse(m[1]); } catch (e) { ld.push(`${name}: ${e.message}`); }
    }
    const noindex = /<meta name="robots" content="[^"]*noindex/i.test(text);
    const isVerification = !/<body/i.test(text);
    const h1Count = (text.match(/<h1[\s>]/gi) || []).length;
    if (!noindex && !isVerification && h1Count !== 1) h1.push(`${name}: ${h1Count} <h1>`);
    const csp = text.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/i);
    if (csp && /frame-ancestors/.test(csp[1])) fa.push(name);
    if (/(?:href|src)="https:\/\/joogadtools\.online\/(?:css|js)\//.test(text)) abs.push(name);
    if (csp && !/script-src[^;]*'unsafe-inline'/.test(csp[1])) {
      const inline = [...text.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi)]
        .filter(m => m[1].trim());
      if (inline.length) inl.push(`${name}: ${inline.length} inline <script>`);
    }
  }
  check('TEST-003', 'JSON-LD parses', ld);
  check('TEST-004', 'Exactly one <h1> per indexable page', h1);
  check('TEST-005', 'No frame-ancestors in <meta> CSP', fa);
  check('TEST-007', 'No absolute production URLs for site CSS/JS', abs);
  check('TEST-008', 'No inline <script> blocked by the page CSP', inl);
}

// TEST-006
{
  const defined = new Set();
  const used = new Map();
  for (const file of [...css, ...html, ...js]) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) defined.add(m[1]);
    for (const m of text.matchAll(/var\((--[a-zA-Z0-9-]+)\s*(,)?/g)) {
      if (m[2]) continue; // has a fallback
      if (!used.has(m[1])) used.set(m[1], new Set());
      used.get(m[1]).add(rel(file));
    }
  }
  const f = [...used].filter(([v]) => !defined.has(v)).map(([v, s]) => `${v} (${[...s].join(', ')})`);
  check('TEST-006', 'CSS custom properties are defined', f);
}

// TEST-009 — markup built in JS must not carry inline handlers: every page's
// CSP omits 'unsafe-inline', so onclick="..." inside a template string is dead.
{
  const f = [];
  for (const file of js) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*\/\//.test(line)) return; // comments describing the old bug
      if (/<[a-z][^>]*\son[a-z]+\s*=\s*\\?["']/i.test(line)) f.push(`${rel(file)}:${i + 1}`);
    });
  }
  check('TEST-009', 'No inline on* handlers in JS-generated markup', f);
}

let failed = 0;
for (const r of results) {
  const ok = r.failures.length === 0;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.id}  ${r.name}`);
  for (const x of r.failures.slice(0, 20)) console.log(`        - ${x}`);
  if (r.failures.length > 20) console.log(`        ... and ${r.failures.length - 20} more`);
}
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
