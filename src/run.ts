// Empirical probe: what does a two-tree membership check put on-chain?
//
// Alice is in tree A only, Bob is in tree B only. Both call the SAME circuit,
// both pass, neither discloses the result. We print each one's public
// transcript. If they differ in a way that says which tree matched, the
// membership pattern is publicly recoverable.
import {
  Contract, type Ledger, ledger, pureCircuits,
} from './managed/probe/contract/index.js';
import { witnesses, createPrivateState, type ProbePrivateState } from './witnesses.js';
import {
  type CircuitContext, QueryContext, sampleContractAddress,
  createConstructorContext, CostModel,
} from '@midnight-ntwrk/compact-runtime';

const key = (label: string): Uint8Array => {
  const b = new Uint8Array(32);
  b.set(new TextEncoder().encode(label).slice(0, 32));
  return b;
};

// Shape-agnostic printer: we do not assume what root() returns.
const show = (v: any): string => {
  if (v == null) return String(v);
  if (v instanceof Uint8Array) return Buffer.from(v).toString('hex');
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'object') {
    if (v.field !== undefined) return `field:${v.field}`;
    if (v.bytes !== undefined) return show(v.bytes);
    try { return JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x)); }
    catch { return Object.prototype.toString.call(v); }
  }
  return String(v);
};

const hexKey = (u: Uint8Array) => Buffer.from(u).toString('hex');

const contract = new Contract<ProbePrivateState>(witnesses);
const addr = sampleContractAddress();

const boot = createPrivateState(key('deployer'));
const init = contract.initialState(createConstructorContext(boot, hexKey(key('deployer'))));

let ctx: CircuitContext<ProbePrivateState> = {
  currentPrivateState: init.currentPrivateState,
  currentZswapLocalState: init.currentZswapLocalState,
  currentQueryContext: new QueryContext(init.currentContractState.data, addr),
  costModel: CostModel.initialCostModel(),
};

const as = (sk: Uint8Array) => { ctx = { ...ctx, currentPrivateState: createPrivateState(sk) }; };
const commit = (r: any) => { ctx = r.context; return r; };
const led = (): Ledger => ledger(ctx.currentQueryContext.state);

const alice = key('alice');
const bob   = key('bob');

commit(contract.impureCircuits.enrolA(ctx, pureCircuits.leafFor(alice)));
commit(contract.impureCircuits.enrolB(ctx, pureCircuits.leafFor(bob)));

console.log('=== ledger after enrolment ===');
console.log('treeA.root() ->', show(led().treeA.root()));
console.log('treeB.root() ->', show(led().treeB.root()));

const dump = (who: string, sk: Uint8Array) => {
  as(sk);
  const r: any = commit(contract.impureCircuits.proveEither(ctx));

  console.log(`\n================ ${who} ================`);
  console.log('CircuitResults keys :', Object.keys(r));
  if (r.proofData) console.log('proofData keys      :', Object.keys(r.proofData));
  if (r.context)   console.log('context keys        :', Object.keys(r.context));

  const seen: [string, any][] = [
    ['proofData.publicTranscript',  r?.proofData?.publicTranscript],
    ['proofData.public_transcript', r?.proofData?.public_transcript],
    ['proofData.input',             r?.proofData?.input],
    ['proofData.output',            r?.proofData?.output],
    ['publicTranscript',            r?.publicTranscript],
    ['context.transcript',          r?.context?.transcript],
  ];
  for (const [name, v] of seen) {
    if (v === undefined) continue;
    console.log(`\n--- ${name} ---`);
    console.dir(v, { depth: 10, maxArrayLength: 400 });
  }
};

dump('ALICE  (tree A only)', alice);
dump('BOB    (tree B only)', bob);

console.log('\nproofCount:', show(led().proofCount));
