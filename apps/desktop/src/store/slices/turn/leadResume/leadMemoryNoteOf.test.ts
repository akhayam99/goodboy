// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { leadMemoryNoteOf } from './leadMemoryNoteOf';

const base = {
  input: { origin: 'delegation' },
  kind: 'auto',
  agent: { providerSessionProviderId: 'anthropic' },
  provider: 'codex',
  isRenewed: false,
} as const;

describe('leadMemoryNoteOf', () => {
  it('says a move of the Lead once, on the turn that moves', () => {
    expect(leadMemoryNoteOf(base)).toEqual({
      message:
        'Moved to Codex. It goes on from the plan, the decisions and the work of its agents.',
      memory: 'moved',
    });
    expect(leadMemoryNoteOf({ ...base, agent: { providerSessionProviderId: 'codex' } })).toBeNull();
  });

  it('says nothing on a first turn, for another agent, and on a retry that says it itself', () => {
    expect(leadMemoryNoteOf({ ...base, agent: {} })).toBeNull();
    expect(leadMemoryNoteOf({ ...base, kind: 'implementer' })).toBeNull();
    expect(
      leadMemoryNoteOf({
        ...base,
        input: {
          origin: 'delegation',
          retry: { attempt: 1, provider: 'codex', model: 'gpt-5.6-terra', attachmentRefs: [] },
        },
      }),
    ).toBeNull();
  });

  it('says that the chat started again', () => {
    expect(leadMemoryNoteOf({ ...base, isRenewed: true })).toMatchObject({ memory: 'renewed' });
  });
});
