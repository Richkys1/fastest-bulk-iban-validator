// Bulk IBAN checksum validator.
//
// The whole input is scanned once as raw bytes: no string is ever built for
// a line. A 256-entry table classifies each byte (digit value 0-9, letter
// value 10-35 for both cases, space, LF, or "anything else"), and a
// 97x36 transition table folds each character of the IBAN body straight
// into the running mod-97 remainder, so the inner loop is two table
// lookups and no division.
//
// Rearrangement trick: a valid IBAN's first four characters expand to
// exactly six decimal digits (two letters, then two check digits), so
// instead of physically moving them to the end we keep the body's
// remainder S and the prefix's exact value P, and finish with
// (S * 10^6 + P) mod 97 = (S * 27 + P) mod 97.
//
// Anything that already decides a line (bad character, digit where a
// letter belongs, a 35th character) jumps straight to the next LF with
// Buffer.indexOf instead of scanning the rest of the line.

import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

let inPath, outPath;
if (process.argv[2]) {
  // Local testing only; the grader passes no arguments.
  inPath = process.argv[2];
  outPath = process.argv[3];
} else {
  const name = readdirSync('/input')[0];
  inPath = '/input/' + name;
  outPath = '/output/' + (name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out');
  mkdirSync('/output', { recursive: true });
}

const buf = readFileSync(inPath);
const n = buf.length;

// Byte classification: -1 other, -2 space, -3 LF, else the IBAN value.
const val = new Int8Array(256).fill(-1);
for (let d = 0; d < 10; d++) val[48 + d] = d;
for (let l = 0; l < 26; l++) {
  val[65 + l] = 10 + l;
  val[97 + l] = 10 + l;
}
val[32] = -2;
val[10] = -3;

// trans[s * 36 + v]: remainder after appending value v to a number whose
// remainder is s. Digits append one decimal digit, letters append two.
// At 3.5 KiB the table stays cache-hot; a wider per-byte table was slower.
const trans = new Uint8Array(97 * 36);
for (let s = 0; s < 97; s++) {
  for (let v = 0; v < 36; v++) {
    trans[s * 36 + v] = (s * (v < 10 ? 10 : 100) + v) % 97;
  }
}

let out = Buffer.allocUnsafe(n + 64);
let o = 0;

let pos = 0;      // non-space characters seen on this line
let c0 = 88;      // 'X'
let c1 = 88;
let prefix = 0;   // exact value of the first four characters, expanded
let suffix = 0;   // mod-97 remainder of the body (characters from 5 on)
let bad = 0;

function emit() {
  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2 + 64);
    bigger.set(out.subarray(0, o));
    out = bigger;
  }
  // Fewer than two leading letters (e.g. a lone "A") answers XX, not AX.
  if (pos < 2) {
    c0 = 88;
    c1 = 88;
  }
  out[o++] = c0;
  out[o++] = c1;
  if (!bad && pos >= 15 && (suffix * 27 + prefix) % 97 === 1) {
    out[o++] = 32; out[o++] = 86; out[o++] = 65; out[o++] = 76;
    out[o++] = 73; out[o++] = 68; out[o++] = 10; // " VALID\n"
  } else {
    out[o++] = 32; out[o++] = 73; out[o++] = 78; out[o++] = 86;
    out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68;
    out[o++] = 10; // " INVALID\n"
  }
  pos = 0;
  c0 = 88;
  c1 = 88;
  prefix = 0;
  suffix = 0;
  bad = 0;
}

let i = 0;
while (i < n) {
  const c = buf[i];
  const v = val[c];
  if (v >= 0) {
    if (pos >= 4) {
      if (pos === 34) {
        bad = 1;
        const j = buf.indexOf(10, i);
        i = j < 0 ? n : j;
        continue;
      }
      suffix = trans[suffix * 36 + v];
      pos++;
      i++;
    } else if (pos < 2) {
      if (v < 10) {
        // A digit among the first two characters: answer is XX INVALID.
        c0 = 88;
        c1 = 88;
        bad = 1;
        const j = buf.indexOf(10, i);
        i = j < 0 ? n : j;
        continue;
      }
      if (pos === 0) c0 = c & 95; else c1 = c & 95;
      prefix = prefix * 100 + v;
      pos++;
      i++;
    } else {
      if (v >= 10) {
        // Check positions must be digits; CC is already known.
        bad = 1;
        const j = buf.indexOf(10, i);
        i = j < 0 ? n : j;
        continue;
      }
      prefix = prefix * 10 + v;
      pos++;
      i++;
    }
  } else if (v === -2) {
    i++;
  } else if (v === -3) {
    emit();
    i++;
  } else {
    if (pos < 2) {
      c0 = 88;
      c1 = 88;
    }
    bad = 1;
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j;
  }
}
// The spec ends every line with LF; this only covers a truncated last line.
if (n > 0 && buf[n - 1] !== 10) emit();

writeFileSync(outPath, out.subarray(0, o));
