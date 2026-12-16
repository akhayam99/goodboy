import { describe, expect, it } from 'vitest';
import { slottedPhraseOf } from './slottedPhraseOf';

describe('a declared phrase in the fast lane', () => {
  it('turns the example name into the slot of its kind', () => {
    expect(
      slottedPhraseOf({
        text: 'open the Acme workspace',
        schema: { workspace: { kind: 'workspace' } },
      }),
    ).toEqual({ text: 'open the {workspace} workspace', fixed: {} });
    expect(
      slottedPhraseOf({ text: 'force stop port 3000', schema: { port: { kind: 'port' } } }),
    ).toEqual({ text: 'force stop port {port}', fixed: {} });
    expect(
      slottedPhraseOf({ text: 'stop the reviewer', schema: { agent: { kind: 'agent' } } }),
    ).toEqual({ text: 'stop the {agent}', fixed: {} });
  });

  it('turns the words after the connector into the text arg', () => {
    expect(
      slottedPhraseOf({
        text: 'rename the chat to webhook ideas',
        schema: { chat: { kind: 'chat' }, title: { kind: 'text' } },
      }),
    ).toEqual({ text: 'rename the chat to {title}', fixed: {} });
    expect(
      slottedPhraseOf({
        text: 'new session on ledger-core to add a CSV export',
        schema: { project: { kind: 'project' }, goal: { kind: 'text', isOptional: true } },
      }),
    ).toEqual({ text: 'new session on {project} to {goal}', fixed: {} });
  });

  it('reads a choice the phrase says as a fixed value', () => {
    expect(
      slottedPhraseOf({
        text: 'hide the inner column',
        schema: { mode: { kind: 'choice', choices: ['show', 'hide'] } },
      }),
    ).toEqual({ text: 'hide the inner column', fixed: { mode: 'hide' } });
  });

  it('drops a phrase whose required text or choice it cannot read', () => {
    expect(
      slottedPhraseOf({
        text: 'call this terminal tests',
        schema: { tab: { kind: 'terminalTab', isScreenDefault: true }, title: { kind: 'text' } },
      }),
    ).toBeNull();
    expect(
      slottedPhraseOf({
        text: 'open the help',
        schema: { mode: { kind: 'choice', choices: ['open', 'close'] } },
      }),
    ).toEqual({ text: 'open the help', fixed: { mode: 'open' } });
    expect(
      slottedPhraseOf({
        text: 'toggle the help',
        schema: { mode: { kind: 'choice', choices: ['open', 'close'] } },
      }),
    ).toBeNull();
  });

  it('drops a phrase that would leave two objects or a model to the screen', () => {
    expect(
      slottedPhraseOf({
        text: 'merge the meeting into the earlier one',
        schema: { meeting: { kind: 'meeting' }, into: { kind: 'meeting' } },
      }),
    ).toBeNull();
    expect(
      slottedPhraseOf({
        text: 'switch to a cheaper model',
        schema: { agent: { kind: 'agent', isScreenDefault: true }, model: { kind: 'model' } },
      }),
    ).toBeNull();
  });
});
