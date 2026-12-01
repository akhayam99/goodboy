import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const THIRD_PARTY_RE = /\bGoodboy\b|\bGOODBOY\b|\bAuto\b/;

const LEAD_FACING_FILES = [
  'resolveDelegateChild.ts',
  'pushAutoBranch.ts',
  'settledPush/pushSettledPublish.ts',
  'close/closeTarget.ts',
  'talk/routeAutoChildTurn.ts',
  'talk/stopChild.ts',
  'asks/publishHeldPullRequest.ts',
  'publishAct.ts',
] as const;

describe('the texts the Lead and its agents read from the runtime', () => {
  for (const file of LEAD_FACING_FILES) {
    it(`${file} names neither Goodboy nor Auto`, () => {
      const source = readFileSync(join(__dirname, file), 'utf8');

      expect(source).not.toMatch(THIRD_PARTY_RE);
    });
  }
});
