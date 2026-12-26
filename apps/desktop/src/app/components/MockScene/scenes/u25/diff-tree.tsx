import { createRef, useMemo, useState, type ComponentProps } from 'react';
import type { FileDiff } from '@goodboy/types';
import { ChangeTree } from '../../../../../features/diff/components/ChangeTree';
import { buildChangeTree } from '../../../../../features/diff/lib/changeTree';
import { NO_KINDS } from '../../../../../features/diff/lib/commentKinds';

type FileParams = {
  readonly path: string;
  readonly additions: number;
  readonly deletions: number;
};

const fileAt = ({ path, additions, deletions }: FileParams): FileDiff => ({
  path,
  status: 'modified',
  additions,
  deletions,
  binary: false,
  hunks: [],
});

const FILES = [
  fileAt({ path: 'src/ledger/export/csv/writer.ts', additions: 42, deletions: 6 }),
  fileAt({ path: 'src/ledger/export/csv/header.ts', additions: 8, deletions: 2 }),
  fileAt({ path: 'src/ledger/export/page.tsx', additions: 17, deletions: 3 }),
  fileAt({ path: 'src/ledger/totals.ts', additions: 5, deletions: 5 }),
  fileAt({ path: 'src/notify/relay/queue/retry.ts', additions: 21, deletions: 9 }),
  fileAt({ path: 'package.json', additions: 1, deletions: 1 }),
];

const HEAD = {
  shown: 'changed',
  onShown: () => undefined,
  left: FILES.length,
  find: { isShown: false, isByHand: false, open: () => undefined, close: () => undefined },
  query: '',
  onQuery: () => undefined,
  filterRef: createRef<HTMLInputElement>(),
} satisfies ComponentProps<typeof ChangeTree>['head'];

const NO_COLLAPSED: ReadonlySet<string> = new Set();

const NO_STATE = () => 'none' as const;

const NO_KINDS_OF = () => NO_KINDS;

const NOTHING = () => undefined;

const DiffTreeScene = () => {
  const [activePath, setActivePath] = useState<string | null>('src/ledger/export/csv/writer.ts');
  const tree = useMemo(() => buildChangeTree({ files: FILES }), []);
  return (
    <div className="h-screen w-80 bg-background p-3">
      <ChangeTree
        tree={tree}
        allFiles={FILES}
        head={HEAD}
        onClear={NOTHING}
        activePath={activePath}
        collapsed={NO_COLLAPSED}
        onToggleFolder={NOTHING}
        onPick={setActivePath}
        stateOf={NO_STATE}
        kindsOf={NO_KINDS_OF}
        isReadOnly={false}
        onToggleViewed={NOTHING}
        onLeave={NOTHING}
      />
    </div>
  );
};

export const U25_DIFF_TREE_SCENES = { 'diff-tree-indent': DiffTreeScene };
