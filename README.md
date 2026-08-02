# checkRoot transcript probe

Reproduction harness for the Compact docs page
[Merkle membership and the public transcript](https://docs.midnight.network/compact/merkle-membership-privacy).

It answers two questions empirically rather than by reasoning:

1. Is `HistoricMerkleTree.checkRoot` a public boundary?
2. Does the result of each membership check reach the public transcript?

Verified against Compact **0.31.1** and `@midnight-ntwrk/compact-runtime` **0.16.0**.

## Run it

```
npm install
npm run probe1   # expected to FAIL to compile
npm run probe2   # same contract with disclose(), compiles
npm run probe3   # prints the public transcript for two different callers
npm run probe4   # the single-tree fix, prints a verdict
```

## What each probe shows

### probe1: `checkRoot` is a public boundary

`src/probe-nodisclose.compact` is identical to `src/probe.compact` with
`disclose()` removed from the `checkRoot` argument. The compiler rejects it and
names **three** disclosure channels:

```
nature of the disclosure:
  ledger operation might disclose a hash of the witness value
nature of the disclosure:
  ledger operation might disclose a hash of the boolean value of the witness value
nature of the disclosure:
  ledger operation might disclose a hash of a modulus of a hash of the witness value
```

The second channel is the result of the check. One `disclose()` consents to all three.

### probe3: the result is in the transcript

Two callers run the same circuit against two trees. Alice is enrolled in tree A
only, Bob in tree B only. Neither discloses the outcome. Reading
`proofData.publicTranscript`:

| Caller | check vs treeA | check vs treeB |
|---|---|---|
| Alice | `popeq → [1]` | `popeq → []` |
| Bob | `popeq → []` | `popeq → [1]` |

Each `checkRoot` compiles to `member` followed by `popeq`, and `popeq` writes the
answer into the transcript, tagged with the ledger field index it ran against.

### probe4: the fix

One shared tree, with the issuer folded into the leaf as
`hash(domain, secretKey, issuerTag)`. A caller attested by issuers (A, B) and one
attested by (B, C) produce byte-identical transcripts:

```
identical transcript shape : true
identical pushed roots     : true
```

The booleans are still public. They are now constant, because the circuit
requires both checks to pass. You cannot hide what `checkRoot` publishes, only
make it uninformative.

## Trade-off

The fix cannot express "any two of three, and I will not say which two." It
expresses "two distinct, both required." Optional membership needs a boolean that
varies between callers, and a boolean that varies is the leak.
