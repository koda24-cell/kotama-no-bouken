// ESLint pilot: conservative rules, no game code execution.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, extname, resolve } from 'node:path';

const [deps, file] = process.argv.slice(2);
const require = createRequire(resolve(deps, 'package.json'));
const { Linter } = require('eslint');
const code = readFileSync(file, 'utf8');
const rules = {
  'no-dupe-args': 'error',
  'no-dupe-keys': 'error',
  'no-unreachable': 'error',
  'no-unsafe-finally': 'error',
  'no-obj-calls': 'error',
  'no-invalid-regexp': 'error',
  'valid-typeof': 'error',
};
function lint(sourceType) {
  const linter = new Linter();
  return linter.verify(code, [{ languageOptions: { ecmaVersion: 'latest', sourceType }, rules, linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' } }], { filename: basename(file) });
}
const ext = extname(file);
let messages = lint(ext === '.cjs' ? 'commonjs' : 'module');
if (ext === '.js' && messages.some(m => m.fatal)) {
  // Legacy classic browser scripts and ES modules share the .js extension.
  const classic = lint('script');
  if (!classic.some(m => m.fatal)) messages = classic;
}
const findings = messages.filter(m => m.severity === 2).map(m => ({
  line: m.line || 1, column: m.column || 1, rule: m.ruleId || 'parse-error'
}));
console.log(JSON.stringify(findings));
process.exitCode = findings.length ? 1 : 0;
