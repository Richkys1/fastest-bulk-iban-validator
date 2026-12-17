# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?ref=xmc7n7gx)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Richkys1/fastest-bulk-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?ref=xmc7n7gx)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Richkys1/fastest-bulk-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?ref=xmc7n7gx)

`main.ts` (Node.js 22, standard library only) reads the one file in
`/input`, validates each line as an IBAN, and writes one
`<CC> VALID` / `<CC> INVALID` line per input line to `/output/<id>.out`
(`XX INVALID` when the first two non-space characters are not both ASCII
letters). Spaces are stripped and letters upper-cased; a line is valid
when it is 15–34 characters, matches `^[A-Z]{2}\d{2}[A-Z0-9]+$`, and the
rearranged number is 1 mod 97. No country list is consulted.

## How it stays fast

The input is scanned once as raw bytes — no string is ever built for a
line. A 256-entry table classifies each byte, and a 97×36 transition
table folds every body character straight into the running mod-97
remainder, so the inner loop is two table lookups and no division.

The rearrangement is arithmetic instead of physical: the first four
characters always expand to exactly six decimal digits, so with the
body's remainder `S` and the prefix's exact expanded value `P`, the
check is `(S * 27 + P) mod 97 === 1` (since 10^6 ≡ 27 mod 97).

A line that is already decided — a bad character, a digit where a letter
belongs, a 35th character — jumps to the next newline with
`Buffer.indexOf` instead of scanning the rest. Answers are written as
bytes into one preallocated buffer.

## Checking it

The public examples (brief, edges, and the 95,189-line practice file)
all match the reference output byte for byte. Locally the practice file
runs in roughly 0.20 s wall time including Node start-up. Passing two
extra arguments (`node main.ts in.txt out.txt`) runs it outside the
grader layout for testing.

Bounty: https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?ref=xmc7n7gx
Referral code: `xmc7n7gx`

## License

MIT — see [LICENSE](LICENSE).
