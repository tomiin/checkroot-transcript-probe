// Does the single-tree design actually close the leak?
//
// Alice is attested by issuers (A,B). Bob by (B,C). Different issuer sets.
// Both prove "two distinct attestations" against ONE shared tree.
// If the fix works, the two public transcripts are indistinguishable.
import {
  Contract, type Ledger, ledger, pureCircuits,
} from './managed/probe-fixed/contract/index.js';
import { witnesses, createPrivateState, type FixedPrivateState } from './witnesses-fixed.js';
import {
  type CircuitContext, QueryContext, sampleContractAddress,
  createConstructorContext, CostModel,
} from '@midnight-ntwrk/compact-runtime';

const key = (label: string): Uint8Array => {
  const b = new Uint8Array(32);
  b.set(new TextEncoder().encode(label).slice(0, 32));
  return b;
};
const hexKey = (u: Uint8Array) => Buffer.from(u).toString('hex');

const ISSUER = { A: key('issuer-A'), B: key('issuer-B'), C: key('issuer-C') };

const contract = new Contract<FixedPrivateState>(witnesses);
const addr = sampleContractAddress();
const boot = createPrivateState(key('deployer'), ISSUER.A, ISSUER.B);
const init = contract.initialState(createConstructorContext(boot, hexKey(key('deployer'))));

let ctx: CircuitContext<FixedPrivateState> = {
  currentPrivateState: init.currentPrivateState,
  currentZswapLocalState: init.currentZswapLocalState,
  currentQueryContext: new QueryContext(init.currentContractState.data, addr),
  costModel: CostModel.initialCostModel(),
};
const commit = (r: any) => { ctx = r.context; return r; };
const led = (): Ledger => ledger(ctx.currentQueryContext.state);

const alice = key('alice');
const bob   = key('bob');

// Alice attested by A and B. Bob attested by B and C.
for (const [sk, iss] of [
  [alice, ISSUER.A], [alice, ISSUER.B],
  [bob,   ISSUER.B], [bob,   ISSUER.C],
] as [Uint8Array, Uint8Array][]) {
  commit(contract.impureCircuits.enrol(ctx, pureCircuits.taggedLeaf(sk, iss)));
}

// Strip the volatile bits so we compare STRUCTURE, and show the roots separately.
const shape = (t: any[]) => t.map((op) => {
  if (typeof op === 'string') return op;
  const k = Object.keys(op)[0];
  if (k === 'push') return 'push(<32 bytes>)';
  if (k === 'popeq') return `popeq(${JSON.stringify(op.popeq.result.value[0] ?? [])})`;
  if (k === 'idx') return `idx(field ${JSON.stringify(op.idx.path[0]?.value?.value?.[0] ?? [])})`;
  return k;
});
const roots = (t: any[]) =>
  t.filter((op) => typeof op === 'object' && op.push)
   .map((op) => Buffer.from(op.push.value.content.value[0]).toString('hex'));

const run = (who: string, sk: Uint8Array, a: Uint8Array, b: Uint8Array) => {
  ctx = { ...ctx, currentPrivateState: createPrivateState(sk, a, b) };
  const r: any = commit(contract.impureCircuits.proveTwoDistinct(ctx));
  console.log(`\n===== ${who} =====`);
  console.log('transcript shape:');
  for (const s of shape(r.proofData.publicTranscript)) console.log('   ', s);
  console.log('pushed roots:', roots(r.proofData.publicTranscript));
  return { shape: shape(r.proofData.publicTranscript), roots: roots(r.proofData.publicTranscript) };
};

const A = run('ALICE  attested by (A,B)', alice, ISSUER.A, ISSUER.B);
const B = run('BOB    attested by (B,C)', bob,   ISSUER.B, ISSUER.C);

console.log('\n================ VERDICT ================');
const sameShape = JSON.stringify(A.shape) === JSON.stringify(B.shape);
const sameRoots = JSON.stringify(A.roots) === JSON.stringify(B.roots);
console.log('identical transcript shape :', sameShape);
console.log('identical pushed roots     :', sameRoots);
console.log(sameShape && sameRoots
  ? 'INDISTINGUISHABLE — the issuer set is not recoverable from the transcript.'
  : 'STILL DISTINGUISHABLE — the fix does not hold.');
console.log('\nledger tree root:', JSON.stringify(led().tree.root(), (_k, v) => typeof v === 'bigint' ? v.toString() : v));
