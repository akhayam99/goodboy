import { describe, expect, it } from 'vitest';
import { parseVoiceAnswer } from '../parseVoiceAnswer';
import { validateArg } from '../validateArg';
import { createHandleTable } from './handleTable';
import { isHandle } from './isHandle';
import { toolLinesOf } from './toolLinesOf';
import type { VoiceTool } from './voiceTool';
import { voiceToolsOf } from './voiceToolsOf';

const DO_TOOL: VoiceTool = {
  name: 'session.open',
  description: 'Open a session. Said like: "open the rounding session".',
  access: 'do',
  isUntrusted: false,
  args: [{ name: 'session', kind: 'session', shape: 'object', isOptional: false, choices: [] }],
};

const tools = voiceToolsOf({ doTools: [DO_TOOL] });

describe('voice tool registry', () => {
  it('has unique dot case names', () => {
    const names = tools.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z]+(\.[a-zA-Z]+)*$/);
    }
  });

  it('gives every tool a description and a schema', () => {
    for (const tool of tools) {
      expect(tool.description.length).toBeGreaterThan(0);
      for (const arg of tool.args) {
        expect(arg.name.length).toBeGreaterThan(0);
        expect(['object', 'text', 'number', 'choice']).toContain(arg.shape);
        if (arg.shape === 'choice') {
          expect(arg.choices.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('declares the five untrusted reads as untrusted and the rest as trusted', () => {
    const untrusted = tools.filter((tool) => tool.isUntrusted).map((tool) => tool.name);
    expect(untrusted).toEqual([
      'look.checkLog',
      'look.terminal',
      'look.transcript',
      'look.page',
      'look.diff',
    ]);
    expect(tools.filter((tool) => tool.isUntrusted).every((tool) => tool.access === 'look')).toBe(
      true,
    );
  });

  it('declares ask and say once each', () => {
    expect(tools.filter((tool) => tool.access === 'ask').map((tool) => tool.name)).toEqual(['ask']);
    expect(tools.filter((tool) => tool.access === 'say').map((tool) => tool.name)).toEqual(['say']);
  });

  it('writes stable prompt lines', () => {
    expect(toolLinesOf({ tools })).toMatchSnapshot();
  });

  it('writes no section for an access with no tool', () => {
    const lines = toolLinesOf({ tools: tools.filter((tool) => tool.access === 'say') });
    expect(lines).toEqual([
      'Say tool:',
      '- say(text: text, target?: thing object) Give the final answer in one sentence and stop. Optionally point at an object.',
    ]);
  });
});

describe('voice handles', () => {
  const table = createHandleTable<string>({ isSame: ({ a, b }) => a === b });

  it('names the same object with the same handle and a new one with a new handle', () => {
    expect(table.handleOf({ kind: 'session', value: 'id-a' })).toBe('s1');
    expect(table.handleOf({ kind: 'session', value: 'id-b' })).toBe('s2');
    expect(table.handleOf({ kind: 'session', value: 'id-a' })).toBe('s1');
    expect(table.handleOf({ kind: 'pullRequest', value: 'id-a' })).toBe('pr1');
  });

  it('maps a handle back to its kind and value, and an unknown handle to nothing', () => {
    expect(table.entryOf({ handle: 's2' })).toEqual({ kind: 'session', value: 'id-b' });
    expect(table.entryOf({ handle: 's9' })).toBeNull();
  });

  it('recognises the handle shape only', () => {
    expect(isHandle({ value: 's1' })).toBe(true);
    expect(isHandle({ value: 'pr12' })).toBe(true);
    expect(isHandle({ value: 'session' })).toBe(false);
    expect(isHandle({ value: '3f2a9c10-1b2c-4d3e' })).toBe(false);
  });
});

describe('handle args in a plan', () => {
  const catalog = [{ id: 'session.open', args: DO_TOOL.args, description: '' }];

  it('accepts a handle for an object arg', () => {
    const parsed = parseVoiceAnswer({
      text: '{"steps":[{"command":"session.open","args":{"session":{"handle":"s1"}}}]}',
      catalog,
    });
    expect(parsed).toEqual({
      kind: 'plan',
      steps: [{ command: 'session.open', args: { session: { handle: 's1' } } }],
    });
  });

  it('still rejects a raw id in place of a handle or words', () => {
    const idLike = '3f2a9c10-1b2c-4d3e-8f00-aaaaaaaaaaaa';
    expect(
      validateArg({ arg: DO_TOOL.args[0]!, value: { spoken: idLike }, stepNumber: 1 }).kind,
    ).toBe('invalid');
    expect(
      validateArg({ arg: DO_TOOL.args[0]!, value: { handle: idLike }, stepNumber: 1 }).kind,
    ).toBe('invalid');
  });
});
