import { describe, expect, it } from 'vitest';
import type { TerminalFact } from './terminalFact';
import { terminalWaitOf } from './terminalWaitOf';

type FactParams = Partial<Pick<TerminalFact, 'isBusy' | 'isSecretInput' | 'text'>>;

const waitOf = (fact: FactParams) =>
  terminalWaitOf({
    tab: { status: 'running' },
    fact: {
      terminalId: 'tab-1',
      isBusy: false,
      isSecretInput: false,
      text: '',
      offset: 1,
      ...fact,
    },
  });

describe('terminalWaitOf', () => {
  it('reads a question the shell itself asks as a program that waits', () => {
    const question = 'Would you like to update? [Y/n]';
    expect(waitOf({ text: `Last login: today\r\n${question} ` })).toEqual({
      state: 'waiting',
      question,
    });
  });

  it('reads an idle shell as at its prompt, whatever the prompt ends with', () => {
    expect(waitOf({ text: 'northwind % ' }).state).toBe('atPrompt');
    expect(waitOf({ text: 'northwind > ' }).state).toBe('atPrompt');
    expect(waitOf({ text: 'Proceed? [Y/n] y\r\ndone\r\nnorthwind $ ' }).state).toBe('atPrompt');
  });

  it('reads a password asked at an idle shell as secret, and a plain prompt as a prompt', () => {
    expect(waitOf({ text: 'Password: ' }).state).toBe('secret');
    expect(waitOf({ text: 'Enter passphrase for key: ' }).state).toBe('secret');
    expect(waitOf({ text: 'Password: ', isSecretInput: null }).state).toBe('secret');
    expect(waitOf({ text: 'secrets > ' }).state).toBe('atPrompt');
    expect(waitOf({ text: 'northwind/tokens % ' }).state).toBe('atPrompt');
  });

  it('keeps a hidden input of the shell itself secret', () => {
    expect(waitOf({ text: 'Name of the vault', isSecretInput: true }).state).toBe('secret');
  });

  it('reads a busy program by its last line', () => {
    expect(waitOf({ isBusy: true, text: 'Proceed? [Y/n] ' }).state).toBe('waiting');
    expect(waitOf({ isBusy: true, text: 'Password: ' }).state).toBe('secret');
    expect(waitOf({ isBusy: true, text: 'compiling' }).state).toBe('running');
  });
});
