import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type PermissionDecisionKind,
  type PermissionRule,
  type PermissionRuleId,
} from '@goodboy/types';
import { ruleAgainstOf, type RunAct } from './ruleAgainstOf';

const AT = brandId<IsoDateTime>({ value: '2027-01-01T08:00:00.000Z' });

type RuleParams = {
  readonly text?: string;
  readonly tool?: string;
  readonly decision?: PermissionDecisionKind;
};

const ruleOf = ({ text, tool = 'Bash', decision = 'deny' }: RuleParams): PermissionRule => ({
  id: brandId<PermissionRuleId>({ value: 'rule-1' }),
  scope: 'global',
  pattern: { tool, ...(text !== undefined && { argsMatcher: text }) },
  decision,
  priority: 0,
  createdAt: AT,
  updatedAt: AT,
});

const PLAIN: RunAct = { kind: 'push', branch: 'ak/ledger-export', isForce: false };
const FORCE: RunAct = { ...PLAIN, isForce: true };

describe('ruleAgainstOf', () => {
  it.each([
    'git push',
    'git push *',
    'git push:*',
    'git push:* *',
    'git push*',
    'git push origin *',
    'git push -u *',
    'git push -u origin *',
    'git push origin ak/*',
    'git push origin ak/ledger-export',
    'git *',
    'git:*',
    'git:* *',
    '"$GOODBOY_BIN" query github push *',
  ])('a rule on "%s" holds a plain push', (text) => {
    expect(ruleAgainstOf({ rules: [ruleOf({ text })], act: PLAIN })).toContain(
      'A permission rule forbids',
    );
  });

  it.each([
    'git push',
    'git push *',
    'git push --force *',
    'git push -f',
    'git push --force-with-lease *',
    'git *',
  ])('a rule on "%s" holds a force push', (text) => {
    expect(ruleAgainstOf({ rules: [ruleOf({ text })], act: FORCE })).not.toBeNull();
  });

  it.each([
    'git push --force *',
    'git push origin main',
    'git push --tags *',
    'git pull *',
    'git status',
    'pnpm *',
    'gh pr create *',
  ])('a rule on "%s" leaves a plain push alone', (text) => {
    expect(ruleAgainstOf({ rules: [ruleOf({ text })], act: PLAIN })).toBeNull();
  });

  it('holds for a rule on every command or every tool, and not for one on another tool', () => {
    const answers = ['Bash', 'PowerShell', '*', 'Edit'].map((tool) =>
      ruleAgainstOf({ rules: [ruleOf({ tool })], act: PLAIN }),
    );
    expect(answers).toEqual([
      'A permission rule forbids every command',
      'A permission rule forbids every command',
      'A permission rule forbids every command',
      null,
    ]);
  });

  it('an ask counts the same, an allow changes nothing', () => {
    const allow = ruleOf({ text: 'git push *', decision: 'allow' });
    const ask = ruleOf({ text: 'git push *', decision: 'ask' });

    expect(ruleAgainstOf({ rules: [allow], act: PLAIN })).toBeNull();
    expect(ruleAgainstOf({ rules: [allow, ask], act: PLAIN })).toBe(
      'A permission rule asks before "git push"',
    );
  });

  it('knows the commands that open and merge a request', () => {
    const open = [ruleOf({ text: 'gh pr create *' })];
    const merge = [ruleOf({ text: 'glab mr merge *' })];

    expect(ruleAgainstOf({ rules: open, act: { kind: 'pullRequest' } })).toBe(
      'A permission rule forbids "gh pr create"',
    );
    expect(ruleAgainstOf({ rules: open, act: { kind: 'merge' } })).toBeNull();
    expect(ruleAgainstOf({ rules: merge, act: { kind: 'merge' } })).toBe(
      'A permission rule forbids "glab mr merge"',
    );
    expect(ruleAgainstOf({ rules: merge, act: { kind: 'pullRequest' } })).toBeNull();
  });
});
