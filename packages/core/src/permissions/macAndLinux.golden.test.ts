import {
  brandId,
  type IsoDateTime,
  type PermissionDecisionKind,
  type PermissionRequestId,
  type PermissionRule,
  type PermissionRuleId,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { childAskCallOf, childAskVerdictOf } from '../auto/childAskVerdictOf';
import { AUTO_JOBS } from '../auto/jobs';
import { roleToolFlagsOf } from '../auto/roleToolFlags';
import { buildClaudeFlags } from './claude-flags';
import { PermissionEngine } from './engine';
import { NO_ONCE_LIMITS, onceReachOf } from './onceReachOf';
import { oncePatternText, prefixRuleFor } from './permissionActionPatterns';
import { ruleRefusalOf } from './ruleRefusalOf';

const AT = brandId<IsoDateTime>({ value: '2026-12-29T09:00:00.000Z' });
const CONTEXT = {
  sessionId: brandId<SessionId>({ value: 'session-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-acme' }),
};
const ON_MAC_AND_LINUX = { isWindows: false } as const;

type Call = readonly [toolName: string, input: Readonly<Record<string, unknown>>];

const DAILY_CALLS: ReadonlyArray<Call> = [
  ['Bash', { command: 'git status' }],
  ['Bash', { command: 'git push origin main' }],
  ['Bash', { command: 'pnpm test' }],
  ['Bash', { command: 'pnpm --filter payments-api test' }],
  ['Bash', { command: 'rm -rf node_modules' }],
  ['Bash', { command: 'ls -la /Users/rowan/repos/ledger-core' }],
  ['Bash', { command: '"$GOODBOY_BIN" query github pr --id 4' }],
  ['Bash', { command: 'gh api graphql -f query=x' }],
  ['Read', { file_path: '/Users/rowan/repos/ledger-core/src/index.ts' }],
  ['Read', { file_path: '/home/rowan/repos/ledger-core/src/index.ts' }],
  ['Read', { file_path: '/Users/rowan/repos/caffè/perché.md' }],
  ['Read', { file_path: '/Users/rowan/repos/caffè/perché.md'.normalize('NFD') }],
  ['Read', { file_path: '/Users/rowan/My Repos/ledger core/a b.ts' }],
  ['Read', { file_path: '/Users/rowan/.ssh/id_ed25519' }],
  ['Read', { file_path: '/Users/Rowan/Repos/Ledger-Core/README.md' }],
  ['Grep', { pattern: 'refund', path: '/Users/rowan/repos/ledger-core/src' }],
  ['Glob', { pattern: '*.ts', path: '/Users/rowan/repos/ledger-core/' }],
  ['Edit', { file_path: '/Users/rowan/repos/ledger-core/a.ts', old_string: '1', new_string: '2' }],
  ['Write', { file_path: '/Users/rowan/repos/ledger-core/a.ts', content: 'x' }],
  ['WebFetch', { url: 'https://acme.test' }],
  ['mcp__linear__get_issue', { id: 'ENG-1' }],
];

const RARE_CALLS: ReadonlyArray<Call> = [
  ['Bash', { command: 'cd apps && git push origin main' }],
  ['Bash', { command: 'git push' }],
  ['Bash', { command: 'cat a.txt | grep refund' }],
  ['Bash', { command: 'pnpm test > out.txt' }],
  ['Bash', { command: 'echo $HOME' }],
  ['Bash', { command: 'start ledger' }],
  ['Bash', { command: 'source .venv/bin/activate' }],
  ['Bash', { command: 'iex -S mix' }],
  ['Bash', { command: 'git log\ngit push' }],
  ['Read', { file_path: '/Users/rowan/repos/ledger-core/../notify-relay/a.ts' }],
  ['Read', { file_path: '//Users/rowan/repos/ledger-core/a.ts' }],
  ['Read', { file_path: 'docs/notes.md' }],
  ['Read', { file_path: '../notify-relay/a.ts' }],
  ['Read', { file_path: '/w/ledger-core/a.ts' }],
  ['Read', { file_path: '/w/ledger-core/a:b.ts' }],
  ['Read', { file_path: '/home/rowan/repos/ledger-core/a:b.ts' }],
  ['Read', { file_path: '/home/rowan/repos/ledger-core/src/Credentials/form.ts' }],
  ['Read', {}],
  ['Grep', { pattern: 'refund' }],
  ['Grep', { pattern: 'refund', path: 'src' }],
  ['Grep', { pattern: 'refund', path: '/w' }],
  ['Glob', { pattern: '**/*.ts' }],
  ['NotebookEdit', { notebook_path: '/Users/rowan/repos/ledger-core/a.ipynb', new_source: 'x' }],
  ['PowerShell', { command: 'git push' }],
];

type SavedRule = readonly [decision: PermissionDecisionKind, tool: string, argsMatcher?: string];

const SAVED_RULES: ReadonlyArray<SavedRule> = [
  ['allow', 'Bash', 'git *'],
  ['allow', 'Bash', 'pnpm test *'],
  ['allow', 'Read', '//Users/rowan/repos/ledger-core/**'],
  ['allow', 'Read', '//home/rowan/repos/**'],
  ['allow', 'Read', '//Users/rowan/repos/caffè/**'],
  ['allow', 'Edit'],
  ['allow', 'Glob'],
  ['allow', 'mcp__linear__*'],
  ['deny', 'Bash', 'git push *'],
  ['deny', 'Bash', 'rm -rf *'],
  ['deny', 'Edit', '//Users/rowan/repos/ledger-core/**'],
  ['deny', 'Read', '//Users/rowan/.ssh/**'],
  ['ask', 'Bash', 'pnpm *'],
  ['ask', 'WebFetch'],
];

const ruleOf = ([decision, tool, argsMatcher]: SavedRule): PermissionRule => ({
  id: brandId<PermissionRuleId>({ value: `${decision} ${tool}(${argsMatcher ?? ''})` }),
  scope: 'global',
  decision,
  pattern: argsMatcher === undefined ? { tool } : { tool, argsMatcher },
  priority: 0,
  createdAt: AT,
  updatedAt: AT,
});

type DecisionParams = {
  readonly call: Call;
  readonly rules: ReadonlyArray<PermissionRule>;
};

const decisionOf = ({ call: [toolName, input], rules }: DecisionParams): string => {
  const { decision, ruleId } = new PermissionEngine().decide({
    request: {
      id: brandId<PermissionRequestId>({ value: 'request-1' }),
      runId: brandId<ProviderRunId>({ value: 'run-1' }),
      toolUseId: 'tool-use-1',
      toolName,
      input,
      at: AT,
    },
    rules,
    context: CONTEXT,
  });
  return `${decision} by ${ruleId ?? 'no rule'}`;
};

type CallParams = {
  readonly call: Call;
};

const heldAloneOf = ({ call }: CallParams): ReadonlyArray<string> =>
  SAVED_RULES.map((saved) => decisionOf({ call, rules: [ruleOf(saved)] })).filter(
    (text) => !text.endsWith('no rule'),
  );

const offerOf = ({ call: [toolName, input] }: CallParams): string => {
  const { pattern, label, sessionPattern, sessionLabel, isSavable, isDeniable } = prefixRuleFor({
    toolName,
    input,
  });
  return JSON.stringify({
    pattern,
    label,
    sessionPattern,
    sessionLabel,
    isSavable,
    isDeniable,
  });
};

const verdictOf = ({ call: [toolName, input] }: CallParams): string =>
  JSON.stringify(
    childAskVerdictOf({
      job: 'scout',
      toolName,
      input,
      mountRoots: ['/Users/rowan/repos/ledger-core'],
      ...ON_MAC_AND_LINUX,
    }),
  );

const storyOf = ({ call }: CallParams): string => {
  const [toolName, input] = call;
  return [
    `# ${toolName} ${JSON.stringify(input)}`,
    `decision: ${decisionOf({ call, rules: SAVED_RULES.map(ruleOf) })}`,
    ...heldAloneOf({ call }).map((text) => `alone: ${text}`),
    `offer: ${offerOf({ call })}`,
    `once: ${oncePatternText({ toolName, input }) ?? 'nothing'} for ${onceReachOf({ toolName, input, limits: NO_ONCE_LIMITS })}`,
    `agent: ${verdictOf({ call })}`,
    `named: ${childAskCallOf({ toolName, input })}`,
  ].join('\n');
};

const TYPED_RULES: ReadonlyArray<SavedRule> = [
  ...SAVED_RULES,
  ['allow', 'Bash', 'source *'],
  ['allow', 'Bash', '. *'],
  ['allow', 'Bash', 'start *'],
  ['allow', 'Bash', 'iex *'],
  ['allow', 'Bash', 'wt *'],
  ['allow', 'Bash', 'Sudo *'],
  ['allow', 'Bash', 'bash *'],
  ['allow', 'Bash', 'echo $HOME'],
  ['allow', 'Bash', 'pnpm test | tee out.txt'],
  ['allow', 'Bash', 'pnpm test > out.txt'],
  ['allow', 'Bash', 'git log && git status'],
  ['allow', 'Bash', "git commit -m 'refund *"],
  ['deny', 'Bash', 'git log && git status'],
];

describe('permissions on a Mac and on Linux', () => {
  it('reads the calls of every day as version 0.70.1 did', async () => {
    const text = DAILY_CALLS.map((call) => storyOf({ call })).join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/daily-calls.txt');
  });

  it('reads the calls at the edges as version 0.70.1 did', async () => {
    const text = RARE_CALLS.map((call) => storyOf({ call })).join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/rare-calls.txt');
  });

  it('takes and refuses the same typed rules', async () => {
    const text = TYPED_RULES.map((typed) => {
      const { id, pattern, decision } = ruleOf(typed);
      return `${id}: ${ruleRefusalOf({ pattern, decision }) ?? 'taken'}`;
    }).join('\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/typed-rules.txt');
  });

  it('hands the saved rules to the agent as they were saved', async () => {
    const flags = buildClaudeFlags({ rules: SAVED_RULES.map(ruleOf), scope: CONTEXT });

    await expect(`${JSON.stringify(flags, null, 2)}\n`).toMatchFileSnapshot(
      './__snapshots__/mac-and-linux/saved-rules.txt',
    );
  });

  it('gives every role the same grants', async () => {
    const text = AUTO_JOBS.flatMap((role) =>
      [false, true].map((isReadOnly) => {
        const flags = roleToolFlagsOf({
          role,
          mountRoots: ['/Users/rowan/repos/ledger-core'],
          isReadOnly,
          ...ON_MAC_AND_LINUX,
        });
        return `# ${role}${isReadOnly ? ', reading only' : ''}\n${JSON.stringify(flags, null, 1)}`;
      }),
    ).join('\n\n');

    await expect(`${text}\n`).toMatchFileSnapshot('./__snapshots__/mac-and-linux/role-grants.txt');
  });
});
