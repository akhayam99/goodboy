import { describe, expect, it } from 'vitest';
import { messageAuthorOf } from './messageAuthorOf';
import { withAssistantPart } from './withAssistantPart';

describe('messageAuthorOf', () => {
  it('leaves a typed message to the person', () => {
    expect(messageAuthorOf({ text: 'run the tests (all)' })).toEqual({
      isAssistant: false,
      words: 'run the tests (all)',
      added: null,
    });
  });

  it('reads back what the assistant added', () => {
    const text = withAssistantPart({
      words: 'fix them',
      part: 'Lint is red (one file)',
      isWhole: false,
    });

    expect(messageAuthorOf({ text })).toEqual({
      isAssistant: false,
      words: 'fix them',
      added: 'Lint is red (one file)',
    });
  });

  it('reads back a message the assistant wrote', () => {
    const text = withAssistantPart({ words: '', part: 'Webhooks retry twice.', isWhole: true });

    expect(messageAuthorOf({ text })).toEqual({
      isAssistant: true,
      words: 'Webhooks retry twice.',
      added: null,
    });
  });
});
