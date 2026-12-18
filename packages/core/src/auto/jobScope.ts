import type { FileKind, kindOf as kindOfPath } from './fileKind';
import { JOBS, type AutoJobName } from './jobs';

export const JOB_KINDS = {
  scout: [],
  planner: [],
  investigator: [],
  reviewer: [],
  scribe: [],
  implementer: ['code', 'tests', 'config', 'docs'],
  'ci-fixer': ['code', 'tests', 'config', 'docs'],
  tester: ['tests'],
  docs: ['docs'],
  git: ['history'],
} as const satisfies Readonly<Record<AutoJobName, ReadonlyArray<FileKind>>>;

export const OWNER_JOBS = {
  code: 'implementer',
  config: 'implementer',
  tests: 'tester',
  docs: 'docs',
  history: 'git',
} as const satisfies Readonly<Record<FileKind, AutoJobName>>;

export type OutsidePath = Readonly<{
  path: string;
  kind: FileKind;
  owner: AutoJobName;
}>;

export type ScopeVerdict = Readonly<{
  job: AutoJobName;
  inside: ReadonlyArray<string>;
  outside: ReadonlyArray<OutsidePath>;
}>;

type KindOf = typeof kindOfPath;

type ScopeParams = {
  readonly job: AutoJobName;
  readonly changedPaths: ReadonlyArray<string>;
  readonly kindOf: KindOf;
};

export const scopeVerdictOf = ({ job, changedPaths, kindOf }: ScopeParams): ScopeVerdict => {
  const allowed: ReadonlyArray<FileKind> = JOB_KINDS[job];
  const inside: string[] = [];
  const outside: OutsidePath[] = [];
  for (const path of changedPaths) {
    const kind = kindOf({ path });
    if (allowed.includes(kind)) {
      inside.push(path);
      continue;
    }
    outside.push({ path, kind, owner: OWNER_JOBS[kind] });
  }
  return { job, inside, outside };
};

type JobParams = {
  readonly job: AutoJobName;
};

export type ScopeAction = 'none' | 'note' | 'restore';

export const scopeActionOf = ({ job }: JobParams): ScopeAction => {
  const set = JOBS[job].set;
  if (set === 'history') {
    return 'none';
  }
  return set === 'write' ? 'restore' : 'note';
};
