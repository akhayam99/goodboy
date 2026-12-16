import { describe, expect, it } from 'vitest';
import { parseVoiceAnswer } from './parseVoiceAnswer';
import { VOICE_FIXTURE } from './voiceFixture';

type Answer = {
  readonly steps?: unknown;
  readonly clarify?: unknown;
  readonly notUnderstood?: unknown;
};

type TextParams = {
  readonly text: string;
};

const parseText = ({ text }: TextParams) =>
  parseVoiceAnswer({ text, catalog: VOICE_FIXTURE.catalog });

const parse = ({ steps, clarify, notUnderstood }: Answer) =>
  parseText({ text: JSON.stringify({ steps, clarify, notUnderstood }) });

describe('parseVoiceAnswer', () => {
  it('keeps a valid two step plan with a spoken name and a step reference', () => {
    expect(
      parse({
        steps: [
          { command: 'session.open', args: { session: { spoken: 'webhook di payments' } } },
          { command: 'session.archive', args: { session: { from: 'step1' } } },
        ],
      }),
    ).toEqual({
      kind: 'plan',
      steps: [
        { command: 'session.open', args: { session: { spoken: 'webhook di payments' } } },
        { command: 'session.archive', args: { session: { from: 'step1' } } },
      ],
    });
  });

  it('reads a JSON answer wrapped in a code fence and prose', () => {
    const text =
      'Here it is:\n```json\n{"steps":[{"command":"place.open","args":{"place":"calendar"}}]}\n```';
    expect(parseText({ text })).toEqual({
      kind: 'plan',
      steps: [{ command: 'place.open', args: { place: 'calendar' } }],
    });
  });

  it('keeps a spoken place name for the resolver to alias', () => {
    expect(parse({ steps: [{ command: 'place.open', args: { place: 'calendario' } }] })).toEqual({
      kind: 'plan',
      steps: [{ command: 'place.open', args: { place: 'calendario' } }],
    });
  });

  it('rejects text that is not JSON', () => {
    expect(parseText({ text: 'I will open the calendar' })).toEqual({
      kind: 'invalid',
      error: 'The answer was not one JSON object.',
    });
  });

  it.each<[string, Answer, string]>([
    [
      'an unknown command',
      { steps: [{ command: 'pizza.order', args: {} }] },
      'pizza.order is not in the catalog',
    ],
    [
      'an extra arg',
      { steps: [{ command: 'place.open', args: { place: 'calendar', beside: true } }] },
      'has no arg beside',
    ],
    ['a missing arg', { steps: [{ command: 'session.open', args: {} }] }, 'needs arg session'],
    [
      'a bare string for an object arg',
      { steps: [{ command: 'session.open', args: { session: 'webhooks' } }] },
      '{"spoken": "<words>"}',
    ],
    [
      'an id written by the model',
      {
        steps: [
          {
            command: 'session.open',
            args: { session: { spoken: '3f2a9c1e-7b4d-4e2a-9c1e-7b4d4e2a9c1e' } },
          },
        ],
      },
      'looks like an id',
    ],
    [
      'an id in a choice arg',
      { steps: [{ command: 'place.open', args: { place: 'ses01HZX4Q9KJ7M2N8P3R' } }] },
      'looks like an id',
    ],
    [
      'a path for an object arg',
      {
        steps: [
          { command: 'session.open', args: { session: { spoken: '/Users/acme/ledger-core' } } },
        ],
      },
      'looks like an id',
    ],
    [
      'a step reference to itself',
      { steps: [{ command: 'session.archive', args: { session: { from: 'step1' } } }] },
      'earlier step',
    ],
    [
      'a yes or no where a number belongs',
      { steps: [{ command: 'session.setLimit', args: { amount: true } }] },
      'must be a number',
    ],
    [
      'a number where a text belongs',
      {
        steps: [{ command: 'lead.send', args: { session: { spoken: 'this' }, text: 5 } }],
      },
      'must be a text',
    ],
    [
      'a step reference for a choice',
      { steps: [{ command: 'place.open', args: { place: { from: 'step1' } } }] },
      'must be one value from its list',
    ],
    [
      'too many steps',
      {
        steps: Array.from({ length: 9 }, () => ({
          command: 'place.open',
          args: { place: 'board' },
        })),
      },
      'at most 8 steps',
    ],
  ])('rejects %s', (_name, answer, error) => {
    const parsed = parse(answer);
    expect(parsed.kind).toBe('invalid');
    expect(parsed.kind === 'invalid' ? parsed.error : '').toContain(error);
  });

  it('keeps the words said for a number for the resolver to read', () => {
    expect(
      parse({ steps: [{ command: 'session.setLimit', args: { amount: 'cinque dollari' } }] }),
    ).toEqual({
      kind: 'plan',
      steps: [{ command: 'session.setLimit', args: { amount: 'cinque dollari' } }],
    });
  });

  it('leaves out an optional arg nobody said', () => {
    expect(parse({ steps: [{ command: 'session.setLimit', args: { amount: 5 } }] })).toEqual({
      kind: 'plan',
      steps: [{ command: 'session.setLimit', args: { amount: 5 } }],
    });
  });

  it('turns an empty plan with a question into a clarify answer', () => {
    expect(parse({ steps: [], clarify: 'Open or archive it?' })).toEqual({
      kind: 'clarify',
      question: 'Open or archive it?',
    });
  });

  it('turns an empty plan into not understood', () => {
    expect(parse({ steps: [], notUnderstood: true })).toEqual({ kind: 'notUnderstood' });
    expect(parse({ steps: [] })).toEqual({ kind: 'notUnderstood' });
  });
});
