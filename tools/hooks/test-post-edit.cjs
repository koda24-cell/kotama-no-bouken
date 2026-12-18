'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { run, clean, loadParser } = require('./post-edit.cjs');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kotama-hook-'));
const file = path.join(root, 'test file.js');
const event = {hook_event_name:'PostToolUse',tool_name:'Edit',tool_input:{file_path:file}};
const write = source => fs.writeFileSync(file, source);
const read = () => fs.readFileSync(file,'utf8');
let count = 0;
function test(name, fn) { fn(); count++; process.stdout.write('PASS ' + name + '\n'); }
try {
  test('configuration', () => {
    const config = require('../../.claude/settings.json');
    const hook = config.hooks.PostToolUse[0];
    assert.equal(hook.matcher, 'Edit|Write');
    assert.equal(hook.hooks[0].type, 'command');
    assert.equal(hook.hooks[0].command, 'node "${CLAUDE_PROJECT_DIR}/tools/hooks/post-edit.cjs"');
    assert.equal(hook.hooks[0].timeout, 20);
  });
  test('unmarked and idempotent', () => {
    write('console.log("production");\n');
    assert.equal(run(event, root).removed, 0);
    assert.equal(read(), 'console.log("production");\n');
  });
  test('invalid syntax preserved', () => {
    write('const = ;\n');
    assert.throws(() => run(event, root), /javascript-syntax-invalid/);
    assert.equal(read(), 'const = ;\n');
  });
  test('outside and invalid paths rejected', () => {
    assert.throws(() => run({...event,tool_input:{file_path:path.resolve(root,'../outside.js')}},root), /outside-project/);
    assert.throws(() => run({...event,tool_input:{file_path:'relative.js'}},root), /invalid-file-path/);
  });
  test('non-target ignored', () => {
    assert.equal(run({...event,tool_input:{file_path:path.join(root,'x.png')}},root).status,'skipped');
    assert.equal(run({...event,tool_name:'Bash'},root).status,'skipped');
  });
  test('missing parser leaves source unchanged', () => {
    write('console.log("x"); // @debug\n');
    assert.throws(() => run(event,root,()=>{throw new Error('debug-parser-missing');}), /debug-parser-missing/);
    assert.equal(read(),'console.log("x"); // @debug\n');
  });
  test('real stdin and exit code', () => {
    const hookDir=path.join(root,'tools','hooks');
    fs.mkdirSync(hookDir,{recursive:true});
    const hook=path.join(hookDir,'post-edit.cjs');
    fs.copyFileSync(path.join(__dirname,'post-edit.cjs'),hook);
    write('const = ;');
    const result=spawnSync(process.execPath,[hook],{input:JSON.stringify(event),encoding:'utf8'});
    assert.equal(result.status,2);
    assert.match(result.stderr,/javascript-syntax-invalid/);
    assert.ok(!result.stderr.includes(root));
  });
  if (process.argv.includes('--parser')) {
    loadParser();
    test('AST cleanup, CRLF, Write, no change on second pass', () => {
      write('console.log("debug"); // @debug\r\nconsole.log("real");\r\n');
      assert.equal(run({...event,tool_name:'Write'},root).removed,1);
      assert.equal(read(),';\r\nconsole.log("real");\r\n');
      assert.equal(run(event,root).removed,0);
    });
    test('side effects, conditional, string and comment retained', () => {
      const source='console.log(doWork()); // @debug\nif (true) console.log("x"); // @debug\nconst s = "console.log"; // @debug\n/*\nconsole.log("x"); // @debug\n*/\n';
      write(source);
      assert.equal(run(event,root).removed,0);
      assert.equal(read(),source);
      const shadowedConsoleSource = [
        'let total = 1;',
        'console.log("diagnostic"); // @debug',
        'function applyPoints(console) {',
        '  console.log("5"); // @debug',
        '}',
        'applyPoints({ log(points) { total += Number(points); } });',
        '{',
        '  const console = { log() {} };',
        '  console.log("local"); // @debug',
        '}',
        'total;',
      ].join('\n');
      const { runInNewContext } = require('node:vm');
      const shadowed = clean(shadowedConsoleSource, loadParser());
      assert.equal(shadowed.removed, 1);
      assert.equal(shadowed.output, shadowedConsoleSource.replace('console.log("diagnostic"); // @debug', ';'));
      const context = { console: { log() {} } };
      assert.equal(runInNewContext(shadowedConsoleSource, { ...context }), 6);
      assert.equal(runInNewContext(shadowed.output, { ...context }), 6);
    });
    test('directive boundary retained', () => {
      write('console.log("x"); // @debug\n"use strict";\n');
      assert.equal(run(event,root).removed,1);
      assert.equal(read(),';\n"use strict";\n');
    });
  }
  process.stdout.write('PASS total=' + count + '\n');
} finally { fs.rmSync(root,{recursive:true,force:true}); }
