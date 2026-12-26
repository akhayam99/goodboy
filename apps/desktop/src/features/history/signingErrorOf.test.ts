import { describe, expect, it } from 'vitest';
import { CommandError } from '../../shared/lib/invokeCommand';
import { signingErrorOf } from './signingErrorOf';

describe('signingErrorOf', () => {
  it('says that the branch is untouched, with the reason of git', () => {
    const error = new CommandError({ kind: 'not_signed', message: 'gpg failed to sign the data' });
    expect(signingErrorOf({ error })?.message).toBe(
      "Git couldn't sign the new commits, so your branch stays as it was. gpg failed to sign the data",
    );
  });

  it('leaves every other failure as it is', () => {
    expect(signingErrorOf({ error: new CommandError({ kind: 'git', message: 'no' }) })).toBeNull();
    expect(signingErrorOf({ error: new Error('no') })).toBeNull();
  });
});
