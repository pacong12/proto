import { describe, expect, it } from 'vitest';
import { INK_NETWORK } from '../src/chains/ink';
import { protoV4PoolKeyFor, v4Buybacks, v4StackFor } from '../src/chains/fee-splitter';

const GTN = '0x6A627043F8670a5c94A790451b3f2a3239f25d1C' as const;
const NEW_TOKEN = '0x00000000000000000000000000000000000000Aa' as const;
const FIRST_HOOK = '0xcb09e7188198b1419e3d2d3875EDa833D133A0cC';
const FIRST_BUYBACK = '0xc705CD4A255c6e59446Ae649F8786d8E94b4bA64';

describe('Ink stacks', () => {
  it('keeps first-stack tokens on their hook and buyback, whatever the address case', () => {
    expect(v4StackFor(INK_NETWORK, GTN)).toEqual({
      memeHook: FIRST_HOOK,
      buyback: FIRST_BUYBACK,
    });
    expect(protoV4PoolKeyFor(INK_NETWORK, GTN)?.hooks).toBe(FIRST_HOOK);
  });

  it('puts every other token on the current stack', () => {
    expect(protoV4PoolKeyFor(INK_NETWORK, NEW_TOKEN)?.hooks).toBe(INK_NETWORK.contracts.memeHook);
    expect(INK_NETWORK.contracts.memeHook).not.toBe(FIRST_HOOK);
  });

  it('lists both buybacks, the current one first', () => {
    expect(v4Buybacks(INK_NETWORK)).toEqual([INK_NETWORK.contracts.buyback, FIRST_BUYBACK]);
  });
});
