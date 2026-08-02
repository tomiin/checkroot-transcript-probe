const TREE_DEPTH = 4;

export type FixedPrivateState = {
  secretKey: Uint8Array;
  issuers: [Uint8Array, Uint8Array];
};
export const createPrivateState = (
  secretKey: Uint8Array, a: Uint8Array, b: Uint8Array,
): FixedPrivateState => ({ secretKey, issuers: [a, b] });

type PathValue = { leaf: Uint8Array; path: { sibling: { field: bigint }; goes_left: boolean }[] };
const dummyPath = (leaf: Uint8Array): PathValue => ({
  leaf,
  path: Array.from({ length: TREE_DEPTH }, () => ({ sibling: { field: 0n }, goes_left: false })),
});
const pathOrDummy = (tree: any, leaf: Uint8Array): PathValue =>
  (tree.findPathForLeaf(leaf) as PathValue) ?? dummyPath(leaf);

export const witnesses = {
  localSecretKey: ({ privateState }: any) => [privateState, privateState.secretKey],
  firstIssuer:    ({ privateState }: any) => [privateState, privateState.issuers[0]],
  secondIssuer:   ({ privateState }: any) => [privateState, privateState.issuers[1]],
  pathFirst:  ({ privateState, ledger }: any, leaf: Uint8Array) => [privateState, pathOrDummy(ledger.tree, leaf)],
  pathSecond: ({ privateState, ledger }: any, leaf: Uint8Array) => [privateState, pathOrDummy(ledger.tree, leaf)],
};
