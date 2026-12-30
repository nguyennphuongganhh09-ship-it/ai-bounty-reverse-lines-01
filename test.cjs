const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } = require('node:fs');
const { join } = require('node:path');

const dir = mkdtempSync('./reverse-test-');
const file = join(dir, 'input file');
const limit = 64 * 1024 * 1024;

function check(name, input, expected) {
  writeFileSync(file, input, { flag: 'wx' });
  try {
    const result = spawnSync(process.execPath, ['main.ts', file], {
      maxBuffer: limit + 1024,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr.toString());
    assert.equal(result.stderr.length, 0);
    assert.ok(result.stdout.equals(Buffer.from(expected)), name);
    console.log('PASS', name);
  } finally {
    unlinkSync(file);
  }
}

function reference(input) {
  if (!input) return '';
  const lines = input.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines.reverse().join('\n') + '\n';
}

function checkRandomInputs() {
  let seed = 0x5eed1234;
  function pick(size) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed * size / 2 ** 32);
  }
  const tokens = ['a', '猫', '🍀', 'e\u0301', '\0', '\r', '\t', ' ', '\u2028', '\uFEFF'];
  for (let i = 0; i < 32; i++) {
    const lines = Array.from({ length: 2 + pick(500) }, () => {
      if (pick(3) === 0) return '';
      return Array.from({ length: 1 + pick(40) }, () => tokens[pick(tokens.length)]).join('');
    });
    const input = lines.join('\n') + (i % 2 ? '\n' : '終');
    check('random ' + i, input, reference(input));
  }
}

try {
  const missing = spawnSync(process.execPath, ['main.ts'], { encoding: 'utf8' });
  if (missing.error) throw missing.error;
  assert.equal(missing.status, 1);
  assert.equal(missing.stdout, '');
  assert.match(missing.stderr, /^Usage: node main\.ts <input-file>\r?\n$/);
  console.log('PASS missing argument');
  const blanks = '\n'.repeat(300000);
  const runs = blanks + 'first\n' + blanks + 'last\n' + blanks;
  check('long blank runs', runs, reference(runs));
  checkRandomInputs();
  check('empty', '', '');
  check('one blank', '\n', '\n');
  check('only blanks', '\n\n\n', '\n\n\n');
  check('unterminated', 'a\nb', 'b\na\n');
  check('terminated', 'a\nb\n', 'b\na\n');
  check('blank positions', '\na\n\nb\n\n', '\nb\n\na\n\n');
  check('CR and whitespace', ' x \r\n\ty\rz ', '\ty\rz \n x \r\n');
  check('Unicode and NUL', '\uFEFF猫\n🍀\0e\u0301\u2028β', '🍀\0e\u0301\u2028β\n\uFEFF猫\n');
  check('million lines', 'a\nb\n'.repeat(500000), 'b\na\n'.repeat(500000));
  const large = Buffer.alloc(limit, 97);
  const expected = Buffer.alloc(limit + 1, 97);
  expected[limit] = 10;
  check('64 MiB single line', large, expected);
} finally {
  rmdirSync(dir);
}
