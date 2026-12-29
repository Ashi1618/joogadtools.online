/* Gives every page, style and script one version, so browsers fetch the new files after a change.
   Show the version:  node tests/set-version.mjs
   Set the next one:  node tests/set-version.mjs 1.0.1 */
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url)), next = process.argv[2];
if (next && !/^\d+\.\d+\.\d+$/.test(next)) { console.error('Write the version like 1.0.1'); process.exit(1); }
const files = readdirSync(root, {recursive: true}).map(f => f.replaceAll('\\', '/')).filter(f => /\.(html|css|js)$/.test(f) && !/^(\.git|tests)\/|^ahrefs|blog-editor/.test(f));
const mark = /(\?v=|<meta name="version" content="|^\/\* JoogadTools )(\d+\.\d+\.\d+)/gm, found = new Map(); let changed = 0;
for (const f of files) {
  const text = readFileSync(root + f, 'utf8'); let marks = 0;
  const out = text.replace(mark, (_, a, v) => { marks++; found.set(v, (found.get(v) || 0) + 1); return a + (next || v); });
  if (!marks) console.log('no version in', f);
  if (out !== text) { writeFileSync(root + f, out); changed++; }
}
console.log([...found].map(([v, n]) => `${v}: ${n} places`).join(', '), next ? `\nnow ${next}, ${changed} files changed` : `in ${files.length} files`);
