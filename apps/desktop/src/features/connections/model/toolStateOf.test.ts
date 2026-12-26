// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { toolStateOf } from './toolStateOf';

describe('toolStateOf', () => {
  it('reads a missing key as danger', () => {
    expect(
      toolStateOf({
        isConnected: true,
        hasKey: true,
        keyCheck: { status: 'missing', checkedAt: 1 },
      }).tone,
    ).toBe('danger');
  });
});
