import { describe, expect, it } from 'vitest';
import { askedLineOf } from './askedLineOf';

describe('the sentence asked above a step line', () => {
  it('is dropped when the step line says the same thing', () => {
    expect(
      askedLineOf({
        asked: 'Update the main branch of ledger-core from its remote',
        text: 'Update the main branch of ledger-core from its remote',
      }),
    ).toBeNull();
  });

  it('is dropped when the line is the done form of the sentence, in any case', () => {
    expect(
      askedLineOf({
        asked: 'Update the main branch of ledger-core from its remote.',
        text: 'Updated the main branch of ledger-core from its remote',
      }),
    ).toBeNull();
    expect(
      askedLineOf({ asked: 'ARCHIVE THIS SESSION', text: 'Archived this session' }),
    ).toBeNull();
  });

  it('stays when it asks something else than the line says', () => {
    expect(askedLineOf({ asked: 'Which session do you mean?', text: 'Archive the session' })).toBe(
      'Which session do you mean?',
    );
  });

  it('stays null when nothing was asked', () => {
    expect(askedLineOf({ asked: null, text: 'Pin the session' })).toBeNull();
  });
});
