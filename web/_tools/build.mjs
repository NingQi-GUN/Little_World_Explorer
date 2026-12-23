// TypeScript -> JavaScript（transpile-only：单个 typescript.js 没带 lib.*.d.ts，做不了全量类型检查）
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ts = require('./typescript.js');
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(web, 'src');
const outDir = path.join(web, 'js');
let n = 0;
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (name.endsWith('.ts')) {
      const src = fs.readFileSync(full, 'utf8');
      const out = ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } });
      const rel = path.relative(srcDir, full).replace(/\.ts$/, '.js');
      const dest = path.join(outDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, out.outputText, 'utf8');
      n++;
      console.log('  ts -> js', rel);
    }
  }
}
walk(srcDir);
console.log('transpiled', n, 'files; typescript', ts.version);
