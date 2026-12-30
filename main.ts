const { readFileSync } = require('node:fs');

if (!process.argv[2]) {
  console.error('Usage: node main.ts <input-file>');
  process.exit(1);
}
const input = readFileSync(process.argv[2]);
const LF = 10;
const terminated = input[input.length - 1] === LF;
const output = Buffer.alloc(input.length + Number(input.length > 0 && !terminated));

// Exclude one terminal LF. Every remaining LF separates two real lines.
let end = terminated ? input.length - 1 : input.length;
let offset = 0;
while (end >= 0 && input.length > 0) {
  const start = end === 0 ? 0 : input.lastIndexOf(LF, end - 1) + 1;
  offset += input.copy(output, offset, start, end);
  output[offset++] = LF;
  end = start - 1;
}

process.stdout.write(output.subarray(0, offset));
