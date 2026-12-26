import { describe, expect, it } from 'vitest';
import { missingPushRightOf } from './missingPushRightOf';

describe('missingPushRightOf', () => {
  it('reads the right that GitHub names, for a sign in and for a token', () => {
    const line = (kind: string) =>
      `! [remote rejected] fix -> fix (refusing to allow ${kind} to create or update workflow \`.github/workflows/ci.yml\` without \`workflow\` scope)`;
    expect(missingPushRightOf({ message: line('an OAuth App') })).toBe('workflow');
    expect(missingPushRightOf({ message: line('a Personal Access Token') })).toBe('workflow');
  });

  it('says nothing about any other refusal', () => {
    expect(missingPushRightOf({ message: '! [rejected] fix -> fix (fetch first)' })).toBeNull();
    expect(missingPushRightOf({ message: 'Permission to acme/api.git denied' })).toBeNull();
  });
});
