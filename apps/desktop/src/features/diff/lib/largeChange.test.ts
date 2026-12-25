// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseUnifiedDiff } from '@goodboy/core/github';
import { LARGE_PATCH } from '../../../app/components/MockScene/scenes/brand/largeDiffPatch';

describe('a 512-file change', () => {
  it('has the file count the scene promises', () => {
    expect(parseUnifiedDiff(LARGE_PATCH)).toHaveLength(512);
  });
});
