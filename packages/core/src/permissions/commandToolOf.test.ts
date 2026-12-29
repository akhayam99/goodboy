import { describe, expect, it } from 'vitest';
import { askedCommandOf } from './askedCommandOf';
import { commandToolOf } from './commandToolOf';

describe('commandToolOf', () => {
  it.each(['Bash', 'PowerShell'])('names %s and the field that holds its command', (toolName) => {
    expect(commandToolOf({ toolName, isWindows: true })).toMatchObject({
      name: toolName,
      field: 'command',
    });
  });

  it.each(['Read', 'WebFetch', 'bash', 'constructor', ''])('is nothing for %j', (toolName) => {
    expect(commandToolOf({ toolName, isWindows: true })).toBeNull();
  });
});

describe('askedCommandOf', () => {
  it.each(['Bash', 'PowerShell'])('reads the command of a %s call', (toolName) => {
    expect(askedCommandOf({ toolName, input: { command: 'git status' }, isWindows: true })).toBe(
      'git status',
    );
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

describe('a tool called PowerShell on a Mac and on Linux', () => {
  it('is a tool like any other, as Bash is the one shell there', () => {
    const input = { command: 'git status' };
    expect(commandToolOf({ toolName: 'PowerShell' })).toBeNull();
    expect(askedCommandOf({ toolName: 'PowerShell', input })).toBeNull();
    expect(askedCommandOf({ toolName: 'Bash', input })).toBe('git status');
  });
});
