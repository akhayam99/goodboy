import { describe, expect, it } from 'vitest';
import { askedCommandOf } from './askedCommandOf';
import { commandToolOf } from './commandToolOf';

describe('commandToolOf', () => {
  it.each(['Bash', 'PowerShell'])('names %s and the field that holds its command', (toolName) => {
    expect(commandToolOf({ toolName })).toMatchObject({ name: toolName, field: 'command' });
  });

  it.each(['Read', 'WebFetch', 'bash', 'constructor', ''])('is nothing for %j', (toolName) => {
    expect(commandToolOf({ toolName })).toBeNull();
  });
});

describe('askedCommandOf', () => {
  it.each(['Bash', 'PowerShell'])('reads the command of a %s call', (toolName) => {
    expect(askedCommandOf({ toolName, input: { command: 'git status' } })).toBe('git status');
  });

  it.each([null, undefined, 'git status', {}, { command: 7 }])(
    'answers nothing for the unreadable input %j',
    (input) => {
      expect(askedCommandOf({ toolName: 'Bash', input })).toBeNull();
    },
  );

  it('answers nothing for a tool that runs no command', () => {
    expect(askedCommandOf({ toolName: 'Read', input: { command: 'git status' } })).toBeNull();
  });
});
