const TREE_DEPTH = 4;

export type ProbePrivateState = { secretKey: Uint8Array };
export const createPrivateState = (secretKey: Uint8Array): ProbePrivateState => ({ secretKey });

type PathValue = {
  leaf: Uint8Array;
  path: { sibling: { field: bigint }; goes_left: boolean }[];
};

// Well-formed but deliberately invalid path: recomputes to a root that
// matches no tree, so checkRoot returns false instead of the proof failing.
const dummyPath = (leaf: Uint8Array): PathValue => ({
  leaf,
  path: Array.from({ length: TREE_DEPTH }, () => ({
    sibling: { field: 0n },
    goes_left: false,
  })),
});

const pathOrDummy = (
  tree: { findPathForLeaf(leaf: Uint8Array): unknown },
  leaf: Uint8Array,
): PathValue => (tree.findPathForLeaf(leaf) as PathValue) ?? dummyPath(leaf);

export const witnesses = {
  localSecretKey: ({ privateState }: any): [ProbePrivateState, Uint8Array] =>
    [privateState, privateState.secretKey],
  pathA: ({ privateState, ledger }: any, leaf: Uint8Array): [ProbePrivateState, PathValue] =>
    [privateState, pathOrDummy(ledger.treeA, leaf)],
  pathB: ({ privateState, ledger }: any, leaf: Uint8Array): [ProbePrivateState, PathValue] =>
    [privateState, pathOrDummy(ledger.treeB, leaf)],
};
