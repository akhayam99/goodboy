import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type PermissionDecision,
  type PermissionRequestId,
  type PermissionRule,
  type PermissionRuleId,
  type PermissionRulePattern,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { PermissionEngine } from './engine';
import { parseToolPattern } from './matcher';

const AT = brandId<IsoDateTime>({ value: '2024-01-01T00:00:00.000Z' });
const context = {
  sessionId: brandId<SessionId>({ value: 'session-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'ws-1' }),
};

type RuleParams = {
  readonly decision: 'allow' | 'deny';
  readonly pattern: PermissionRulePattern;
  readonly priority: number;
};

const ruleOf = ({ decision, pattern, priority }: RuleParams): PermissionRule => ({
  id: brandId<PermissionRuleId>({ value: decision }),
  scope: 'global',
  decision,
  pattern,
  priority,
  createdAt: AT,
  updatedAt: AT,
});

type DecideParams = {
  readonly toolName: string;
  readonly input: unknown;
  readonly denied: PermissionRulePattern;
  readonly isWindows?: boolean;
  readonly allowPriority?: number;
};

const decide = ({
  toolName,
  input,
  denied,
  isWindows = true,
  allowPriority = 0,
}: DecideParams): PermissionDecision['decision'] =>
  new PermissionEngine({ isWindows }).decide({
    request: {
      id: brandId<PermissionRequestId>({ value: 'req-1' }),
      runId: brandId<ProviderRunId>({ value: 'run-1' }),
      toolUseId: 'tool-use-1',
      toolName,
      input,
      at: AT,
    },
    rules: [
      ruleOf({ decision: 'allow', pattern: { tool: toolName }, priority: allowPriority }),
      ruleOf({ decision: 'deny', pattern: denied, priority: 5 }),
    ],
    context,
  }).decision;

const SECRET_READS = { tool: 'Read', argsMatcher: '//c/work/secret/**' };
const SECRET_EDITS = { tool: 'Edit', argsMatcher: 'C:\\work\\secret\\**' };

describe('a path that can not be placed', () => {
  it.each([
    'C:\\work\\secret\\x.ts.',
    'C:\\work\\secret\\x.ts ',
    'C:\\work\\secret.\\x.ts',
    'C:\\work\\secret\\x.ts::$DATA',
    '//?/C:/work/secret/x.ts',
    '\\\\.\\C:\\work\\secret\\x.ts',
    '\\\\localhost\\c$\\work\\secret\\x.ts',
    '/c/work/secret./x.ts',
    '/c/work/secret/x.ts::$DATA',
    'secret.\\x.ts',
    'C:secret\\x.ts',
    '../work/secret/x.ts',
    '/work/secret/x.ts',
    '/work/ledger-core/x.ts',
    'C:\\work\\SECRET~1\\x.ts',
    '/c/work/SECRET~1/x.ts',
    'SECRET~1\\x.ts',
    './SECRET~1/x.ts',
  ])('%s is never recorded as allowed while the tool has a deny on a path', (path) => {
    const allowPriority = 9;
    const read = { toolName: 'Read', input: { file_path: path }, allowPriority };
    expect(decide({ ...read, denied: SECRET_READS })).toBe('deny');
    expect(decide({ ...read, denied: { tool: 'WebFetch' } })).toBe('allow');
    const search = { toolName: 'Grep', input: { pattern: 'x', path }, allowPriority };
    expect(decide({ ...search, denied: SECRET_READS })).toBe('deny');
    const edit = { toolName: 'Edit', input: { file_path: path }, allowPriority };
    expect(decide({ ...edit, denied: SECRET_EDITS })).toBe('deny');
    expect(decide({ ...edit, denied: SECRET_READS })).toBe('allow');
  });

  it.each(['src', 'src/', './src/x.ts', 'src\\x.ts', '.github/settings.json'])(
    'leaves the search in %s, a folder of the run, to the other rules',
    (path) => {
      const search = { toolName: 'Grep', input: { pattern: 'x', path } };
      expect(decide({ ...search, denied: SECRET_READS, allowPriority: 9 })).toBe('allow');
    },
  );

  it('is read by no rule on a Mac and on Linux, as before', () => {
    const edit = { toolName: 'Edit', input: { file_path: '../work/secret/x.ts' } };
    expect(decide({ ...edit, denied: SECRET_EDITS, isWindows: false })).toBe('allow');
    expect(decide({ ...edit, denied: SECRET_EDITS })).toBe('deny');
  });

  it('leaves a path with a place, and a call that names none, to the rules', () => {
    const plain = { toolName: 'Read', input: { file_path: 'C:\\work\\ledger-core\\x.ts' } };
    expect(decide({ ...plain, denied: SECRET_READS })).toBe('allow');
    const search = { toolName: 'Grep', input: { pattern: 'x' } };
    expect(decide({ ...search, denied: SECRET_READS })).toBe('allow');
  });
});

describe('a path with a short name in it', () => {
  it('fits no allow, since nobody can tell which folder it is', () => {
    const { matches } = parseToolPattern({ pattern: 'Read(//c/work/**)', isWindows: true });
    const ask = { toolName: 'Read' };
    expect(matches({ ...ask, input: { file_path: 'C:\\work\\SECRET~1\\x.ts' } })).toBe(false);
    expect(matches({ ...ask, input: { file_path: 'C:\\work\\secret\\x.ts' } })).toBe(true);
  });
});

describe('a deny on the whole disk', () => {
  it.each(['C:\\work\\x.ts', '/c/work/x.ts', '/work/x.ts'])('holds for %s', (file_path) => {
    const denied = { tool: 'Read', argsMatcher: '//**' };
    expect(decide({ toolName: 'Read', input: { file_path }, denied })).toBe('deny');
  });
});

describe('upper and lower case in a denied path', () => {
  const denied = { tool: 'Read', argsMatcher: '//x/Acme/**' };

  it('makes two folders off Windows, as it did before', () => {
    const ask = { toolName: 'Read', denied };
    const read = { ...ask, isWindows: false };
    expect(decide({ ...read, input: { file_path: '/x/acme/a.ts' } })).toBe('allow');
    expect(decide({ ...read, input: { file_path: '/x/Acme/a.ts' } })).toBe('deny');
  });

  it('is ignored on a drive of Windows, however the path is written', () => {
    const ask = { toolName: 'Read', denied };
    const slashed = { file_path: '/x/acme/a.ts' };
    expect(decide({ ...ask, input: slashed })).toBe('deny');
    expect(decide({ ...ask, input: { file_path: 'X:\\acme\\a.ts' } })).toBe('deny');
  });

  it('is ignored too when a rule names every drive', () => {
    const everywhere = { tool: 'Read', argsMatcher: '//*/Acme/**' };
    const input = { file_path: 'X:\\acme\\a.ts' };
    expect(decide({ toolName: 'Read', input, denied: everywhere })).toBe('deny');
  });
});
