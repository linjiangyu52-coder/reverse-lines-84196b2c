// Reverse the lines of a file, byte for byte.
//
// Only the LF byte (0x0A) ends a line. A CR, a BOM, NUL, a vertical tab
// and every other byte belongs to the line it sits in and is written
// back exactly where it was relative to that line, so the file is
// handled as raw bytes from start to finish and never decoded as text:
// no encoding round-trip can drop a BOM, repair a character or turn a
// CR LF into an LF.
//
// A trailing LF ends the last line; it does not start an extra empty
// line after it. A last line with no LF after it is a line all the
// same, and in the output it gets its LF like every other line. An
// empty file gives an empty output, which is still written.
//
// make.fun's grader starts the program with no argument: it reads the
// only file in /input (<id>.in) and writes its answer to
// /output/<id>.out under the same id. When a path is given as the
// first command-line argument instead, that file is read and the
// result goes to standard output, as the original brief describes.
//
// Method: one pass records where each line starts, then the lines are
// copied back to front into a single preallocated output buffer. The
// output is exactly as long as the input, plus one byte when the
// input does not end in an LF, so nothing is ever reallocated or
// joined piece by piece, however many lines there are.

const fs = require("node:fs");
const path = require("node:path");

const LF = 0x0a;

function reverseLines(data) {
  const length = data.length;
  if (length === 0) {
    return Buffer.alloc(0);
  }

  const endsWithLf = data[length - 1] === LF;

  // Count the lines first so the offset table is allocated once.
  // Every LF ends one line; a tail after the last LF is one more line.
  let lineCount = 0;
  for (let i = 0; i < length; i++) {
    if (data[i] === LF) lineCount++;
  }
  if (!endsWithLf) lineCount++;

  // starts[k] is the byte offset where line k begins. The extra slot
  // at the end holds the offset just past the file, which lets the
  // length of the last line be read the same way as every other line:
  // starts[k + 1] - starts[k] - 1, the -1 removing the line's own LF.
  // For a file with no final LF that formula still holds, because the
  // sentinel sits one past the end of the file.
  const starts = new Int32Array(lineCount + 1);
  let line = 0;
  starts[0] = 0;
  for (let i = 0; i < length; i++) {
    if (data[i] === LF) {
      line++;
      starts[line] = i + 1;
    }
  }
  starts[lineCount] = endsWithLf ? length : length + 1;

  // Copy the lines in reverse order, each followed by a single LF.
  const out = Buffer.allocUnsafe(endsWithLf ? length : length + 1);
  let pos = 0;
  for (let k = lineCount - 1; k >= 0; k--) {
    const from = starts[k];
    const lineLength = starts[k + 1] - from - 1;
    if (lineLength > 0) {
      data.copy(out, pos, from, from + lineLength);
      pos += lineLength;
    }
    out[pos] = LF;
    pos++;
  }
  return out;
}

function main() {
  const arg = process.argv[2];
  if (arg) {
    const data = fs.readFileSync(arg);
    process.stdout.write(reverseLines(data));
    return;
  }

  const names = fs.readdirSync("/input").filter((name) => name.endsWith(".in"));
  if (names.length !== 1) {
    throw new Error(
      "expected exactly one .in file in /input, found " + names.length
    );
  }
  const id = names[0].slice(0, -".in".length);
  const data = fs.readFileSync(path.join("/input", names[0]));
  fs.mkdirSync("/output", { recursive: true });
  // writeFileSync, so the answer is fully on disk before the program
  // ends; nothing is left riding on a stream or a pending callback.
  fs.writeFileSync(path.join("/output", id + ".out"), reverseLines(data));
}

main();
