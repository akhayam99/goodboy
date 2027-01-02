import { describe, expect, it } from 'vitest';
import { ratioToReference } from '@goodboy/types/testing';
import { buildBranchName } from './branchName';

const SAMPLES = 60;
const MOST_TIMES_THE_COPY = 1.1;

type CopyParams = {
  readonly text: string;
};

const copyByCharacter = ({ text }: CopyParams): string => {
  const kept: Array<string> = [];
  for (let index = 0; index < text.length; index += 1) {
    kept.push(text.charAt(index));
  }
  return kept.join('').toLowerCase();
};

describe('buildBranchName stays linear', () => {
  it('on a long run of dashes, in less than a copy made character by character', async () => {
    const template = `a${'-'.repeat(50_000)}b${'-'.repeat(50_000)}`;

    const { ratio, detail } = await ratioToReference({
      subject: () => buildBranchName({ template, values: {} }),
      reference: () => copyByCharacter({ text: template }),
      samples: SAMPLES,
    });

    expect(ratio, detail).toBeLessThan(MOST_TIMES_THE_COPY);
  });
});
