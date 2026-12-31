import type { FirstCommitEntry, FirstCommitPlan } from '@goodboy/types';

type EntryParams = {
  readonly key: string;
  readonly kind: FirstCommitEntry['kind'];
  readonly files: number;
  readonly sample?: ReadonlyArray<string>;
};

const entry = ({ key, kind, files, sample = [key] }: EntryParams): FirstCommitEntry => ({
  key,
  kind,
  files,
  sample,
  isLeftOut: kind !== 'included',
  canToggle: kind !== 'secret',
  isChanged: false,
  ignore: kind === 'included' ? [] : [`/${key}`],
});

export const FIRST_COMMIT_PATH = '/mock/Code/acme-web';

export const FIRST_COMMIT_PLAN: FirstCommitPlan = {
  rootPath: FIRST_COMMIT_PATH,
  start: 'no_git',
  branch: 'main',
  author: { name: 'Dana Reyes', email: 'dana@acme.dev', isFallback: false },
  hasIgnoreFile: false,
  secretsInHistory: [],
  nested: [],
  entries: [
    entry({ key: 'src/', kind: 'included', files: 196 }),
    entry({ key: 'public/', kind: 'included', files: 12 }),
    entry({
      key: '.',
      kind: 'included',
      files: 6,
      sample: ['package.json', 'tsconfig.json', 'README.md'],
    }),
    entry({ key: 'node_modules/', kind: 'dependencies', files: 1204 }),
    entry({ key: 'dist/', kind: 'output', files: 38 }),
    entry({ key: '.env*', kind: 'secret', files: 1, sample: ['.env'] }),
  ],
};
