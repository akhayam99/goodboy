export type BranchType = 'feat' | 'fix' | 'chore' | 'refactor' | 'docs' | 'test';

type Params = {
  readonly text: string;
};

type Rule = {
  readonly type: Exclude<BranchType, 'feat'>;
  readonly words: ReadonlySet<string>;
};

const RULES: ReadonlyArray<Rule> = [
  {
    type: 'fix',
    words: new Set([
      'fix',
      'fixes',
      'fixed',
      'fixing',
      'bug',
      'bugs',
      'bugfix',
      'crash',
      'crashes',
      'crashing',
      'error',
      'errors',
      'broken',
      'regression',
      'fail',
      'fails',
      'failing',
      'failure',
      'wrong',
      'lost',
      'loses',
      'leak',
      'leaks',
      'stuck',
      'hotfix',
      'correggi',
      'correggere',
      'correzione',
      'errore',
      'errori',
      'rotto',
      'rotta',
      'rotti',
      'problema',
      'problemi',
      'perde',
      'perdita',
      'perso',
      'crasha',
      'bloccato',
      'bloccata',
      'sbagliato',
      'sbagliata',
    ]),
  },
  {
    type: 'docs',
    words: new Set([
      'docs',
      'doc',
      'documentation',
      'document',
      'readme',
      'changelog',
      'documentazione',
      'documenta',
    ]),
  },
  {
    type: 'test',
    words: new Set(['test', 'tests', 'testing', 'coverage', 'e2e', 'spec', 'specs']),
  },
  {
    type: 'refactor',
    words: new Set([
      'refactor',
      'refactoring',
      'cleanup',
      'restructure',
      'rename',
      'simplify',
      'riorganizza',
      'rinomina',
      'semplifica',
    ]),
  },
  {
    type: 'chore',
    words: new Set([
      'chore',
      'bump',
      'upgrade',
      'dependency',
      'dependencies',
      'deps',
      'lint',
      'ci',
      'aggiorna',
      'dipendenze',
    ]),
  },
];

export const branchTypeOf = ({ text }: Params): BranchType => {
  const words = new Set(
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word !== ''),
  );
  const rule = RULES.find((candidate) => [...words].some((word) => candidate.words.has(word)));
  return rule?.type ?? 'feat';
};
