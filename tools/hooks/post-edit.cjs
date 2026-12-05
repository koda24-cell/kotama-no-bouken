'use strict';
// Claude Code command hook: no model, network, shell or repository scan.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const MAX = 2 * 1024 * 1024;
const VERSION = '5.8.3';

function syntax(source, ext) {
  const modes = ext === '.mjs' ? ['module'] : ext === '.cjs' ? ['commonjs'] : ['module', 'commonjs'];
  for (const mode of modes) {
    const result = spawnSync(process.execPath, ['--check', '--input-type=' + mode], {
      input: source, encoding: 'utf8', timeout: 5000, maxBuffer: 65536, windowsHide: true,
    });
    if (result.error) throw new Error('syntax-check-unavailable');
    if (result.status === 0) return;
  }
  throw new Error('javascript-syntax-invalid');
}

function loadParser() {
  let ts;
  try { ts = require('typescript'); } catch { throw new Error('debug-parser-missing'); }
  if (ts.version !== VERSION) throw new Error('debug-parser-version-mismatch');
  return ts;
}

function clean(source, ts) {
  const ast = ts.createSourceFile('edited.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (ast.parseDiagnostics.length) throw new Error('debug-parser-rejected-source');
  let checker;
  function isGlobalConsole(identifier) {
    // Resolve local bindings in this file without loading libraries or imports.
    if (!checker) {
      const options = { allowJs: true, noLib: true, noResolve: true, types: [] };
      const host = ts.createCompilerHost(options);
      host.getSourceFile = name => name === ast.fileName ? ast : undefined;
      checker = ts.createProgram([ast.fileName], options, host).getTypeChecker();
    }
    return !checker.getSymbolAtLocation(identifier);
  }

  const edits = [];
  const literal = arg => ts.isStringLiteral(arg) || ts.isNumericLiteral(arg) ||
    ts.isNoSubstitutionTemplateLiteral(arg) ||
    [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(arg.kind);
  function visit(node) {
    if (ts.isWithStatement(node)) return; // A dynamic scope can shadow console.
    if (ts.isExpressionStatement(node) && (ts.isSourceFile(node.parent) || ts.isBlock(node.parent))) {
      const call = node.expression;
      if (ts.isCallExpression(call) && !call.questionDotToken && ts.isPropertyAccessExpression(call.expression) &&
          !call.expression.questionDotToken && ts.isIdentifier(call.expression.expression) &&
          call.expression.expression.text === 'console' && call.expression.name.text === 'log' &&
          call.arguments.every(literal)) {
        const start = node.getStart(ast);
        const end = node.end;
        const left = source.lastIndexOf('\n', start - 1) + 1;
        const next = source.indexOf('\n', end);
        const right = next === -1 ? source.length : next;
        const prefix = source.slice(left, start);
        const suffix = source.slice(end, right);
        if (/^[ \t]*$/.test(prefix) && !/[\r\n]/.test(source.slice(start, end)) &&
            /^[ \t]*\/\/[ \t]*@debug[ \t]*\r?$/.test(suffix) && isGlobalConsole(call.expression.expression)) {
          // Empty statement preserves ASI and directive-prologue boundaries.
          edits.push([left, right, prefix + ';' + (suffix.endsWith('\r') ? '\r' : '')]);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  let output = source;
  for (const [start, end, replacement] of edits.reverse()) {
    output = output.slice(0, start) + replacement + output.slice(end);
  }
  return { output, removed: edits.length };
}

function run(event, root, parser = loadParser) {
  if (!event || event.hook_event_name !== 'PostToolUse' || !['Edit', 'Write'].includes(event.tool_name)) {
    return { status: 'skipped' };
  }
  const target = event.tool_input?.file_path;
  if (typeof target !== 'string' || !path.isAbsolute(target)) throw new Error('invalid-file-path');
  const ext = path.extname(target).toLowerCase();
  if (!['.js', '.mjs', '.cjs'].includes(ext)) return { status: 'skipped' };
  root = fs.realpathSync(root);
  const file = path.resolve(target);
  const relative = path.relative(root, file);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    throw new Error('outside-project');
  }
  const parts = relative.split(path.sep);
  if (parts.some(part => ['.git', 'node_modules', 'vendor', 'dist', 'assets'].includes(part.toLowerCase())) ||
      /\.min\.[cm]?js$/i.test(file)) return { status: 'skipped' };
  let current = root;
  for (const part of parts) {
    current = path.join(current, part);
    if (fs.lstatSync(current).isSymbolicLink()) throw new Error('linked-path');
  }
  const before = fs.lstatSync(file);
  if (!before.isFile() || before.nlink !== 1 || before.size > MAX) throw new Error('unsafe-file');
  const bytes = fs.readFileSync(file);
  const source = bytes.toString('utf8');
  if (!Buffer.from(source, 'utf8').equals(bytes)) throw new Error('non-utf8-source');
  syntax(source, ext);
  if (!source.includes('@debug')) return { status: 'checked', removed: 0 };
  const { output, removed } = clean(source, parser());
  if (!removed) return { status: 'checked', removed: 0 };
  syntax(output, ext);
  const temp = path.join(path.dirname(file), '.post-edit-' + randomUUID() + '.tmp');
  try {
    fs.writeFileSync(temp, output, { encoding: 'utf8', flag: 'wx', mode: before.mode & 0o777 });
    const now = fs.lstatSync(file);
    if (!now.isFile() || now.nlink !== 1 || now.ino !== before.ino || now.dev !== before.dev ||
        !fs.readFileSync(file).equals(bytes)) throw new Error('file-changed-concurrently');
    fs.renameSync(temp, file);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
  return { status: 'cleaned', removed };
}

function main() {
  try {
    const event = JSON.parse(fs.readFileSync(0, 'utf8'));
    const result = run(event, path.resolve(__dirname, '../..'));
    if (result.removed) {
      process.stdout.write(JSON.stringify({hookSpecificOutput:{hookEventName:'PostToolUse',
        additionalContext:'post-edit: removed ' + result.removed + ' marked debug statement(s); syntax passed.'}}) + '\n');
    }
  } catch (error) {
    // Never print file contents, input JSON, absolute paths or stack traces.
    const reason = /^[a-z-]+$/.test(error.message) ? error.message : 'hook-error';
    process.stderr.write('post-edit: blocked (' + reason + '); inspect the edited file. Existing edit is not rolled back.\n');
    process.exitCode = 2;
  }
}

if (require.main === module) main();
module.exports = { run, clean, loadParser };
