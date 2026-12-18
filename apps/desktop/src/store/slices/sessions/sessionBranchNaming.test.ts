import { buildBranchName, DEFAULT_BRANCH_TEMPLATE } from '@goodboy/core/slug';
import { describe, expect, it } from 'vitest';
import { branchTypeOf } from './branchTypeOf';
import { sessionBranchNaming } from './sessionBranchNaming';

type NameParams = {
  readonly goal: string;
  readonly taskIdentifiers?: ReadonlyArray<string>;
};

const nameOf = ({ goal, taskIdentifiers }: NameParams): string => {
  const named = sessionBranchNaming({
    template: DEFAULT_BRANCH_TEMPLATE,
    prefix: 'ak',
    user: null,
    goal,
    ...(taskIdentifiers !== undefined ? { taskIdentifiers } : {}),
  });
  return buildBranchName({ template: named.template, values: named.values });
};

const CASES: ReadonlyArray<{
  readonly name: string;
  readonly goal: string;
  readonly keys?: ReadonlyArray<string>;
  readonly branch: string;
}> = [
  {
    name: 'english bug with key',
    goal: 'Questionnaire is lost after the therapist changes',
    keys: ['ACME-142'],
    branch: 'ak/fix-acme-142-questionnaire-lost-after',
  },
  {
    name: 'italian bug with key keeps whole words under the cap',
    goal: 'Dopo cambio terapeuta il questionario perde le risposte',
    keys: ['NORTHWIND-1655'],
    branch: 'ak/fix-northwind-1655-dopo-cambio-terapeuta',
  },
  {
    name: 'feature with no key',
    goal: 'Add a dark theme for the settings page',
    branch: 'ak/feat-add-dark-theme-settings-page',
  },
  {
    name: 'docs request',
    goal: 'Update the README for payments-api',
    branch: 'ak/docs-update-readme-payments-api',
  },
  {
    name: 'refactor request',
    goal: 'Refactor the ledger-core retry loop',
    branch: 'ak/refactor-ledger-core-retry-loop',
  },
  {
    name: 'test request',
    goal: 'Write tests for the invoice export',
    branch: 'ak/test-write-tests-invoice-export',
  },
  {
    name: 'chore request',
    goal: 'Bump deps in notify-relay',
    branch: 'ak/chore-bump-deps-notify-relay',
  },
  {
    name: 'accents and punctuation',
    goal: 'Fix: l’errore nel caffè di Harborline!!!',
    branch: 'ak/fix-errore-caffe-harborline',
  },
  {
    name: 'very long title stays short',
    goal: 'Implement a completely new onboarding experience for every returning customer of Cascadia across all regions and devices',
    branch: 'ak/feat-implement-completely-new-onboarding',
  },
];

describe('sessionBranchNaming', () => {
  it.each(CASES)('$name', ({ goal, keys, branch }) => {
    const result = nameOf({ goal, ...(keys !== undefined ? { taskIdentifiers: keys } : {}) });
    expect(result).toBe(branch);
    expect(result.slice('ak/'.length).length).toBeLessThanOrEqual(40);
  });

  it('keeps an explicit slug untouched', () => {
    const named = sessionBranchNaming({
      template: DEFAULT_BRANCH_TEMPLATE,
      prefix: 'ak',
      user: null,
      goal: 'Fix the thing',
      explicitSlug: 'existing-branch-name',
    });
    expect(buildBranchName({ template: named.template, values: named.values })).toBe(
      'ak/existing-branch-name',
    );
  });

  it('keeps the untitled session name without a type', () => {
    expect(nameOf({ goal: '' })).toBe('ak/session');
  });
});

describe('branchTypeOf', () => {
  it.each([
    ['Crash when opening the inbox', 'fix'],
    ['Il questionario perde le risposte', 'fix'],
    ['Add a CSV export', 'feat'],
    ['Document the release flow', 'docs'],
  ] as const)('%s is %s', (text, type) => {
    expect(branchTypeOf({ text })).toBe(type);
  });
});
