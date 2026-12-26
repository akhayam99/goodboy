import type { FileDiff } from '@goodboy/types';
import { fileKindOf, type FileKind } from './fileStatus';
import { sameEditKeyOf } from './sameEditKeyOf';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
};

type FileParams = {
  readonly file: FileDiff;
};

type GroupKind = 'code' | 'tests' | 'same' | 'config' | 'moved' | 'generated';

type KindParams = {
  readonly kind: GroupKind;
};

export type ChangeGroup = {
  readonly id: string;
  readonly kind: GroupKind;
  readonly label: string;
  readonly files: ReadonlyArray<FileDiff>;
};

export const GROUP_ID_PREFIX = 'group:';

const SAME_EDIT_MIN = 5;

const GROUP_OF_KIND = {
  source: 'code',
  test: 'tests',
  config: 'config',
  docs: 'config',
  generated: 'generated',
} as const satisfies Record<FileKind, GroupKind>;

const LABEL = {
  code: 'Code',
  tests: 'Tests',
  same: 'Same edit',
  config: 'Config and docs',
  moved: 'Moved, nothing edited',
  generated: 'Generated',
} as const satisfies Record<GroupKind, string>;

const weightOf = ({ file }: FileParams): number => file.additions + file.deletions;

const isOnlyMoved = ({ file }: FileParams): boolean =>
  file.status === 'renamed' && !file.binary && weightOf({ file }) === 0;

const sameEditsOf = ({ files }: Params): ReadonlyArray<ReadonlyArray<FileDiff>> => {
  const byEdit = new Map<string, Array<FileDiff>>();
  for (const file of files) {
    const key = sameEditKeyOf({ file });
    if (key !== null) {
      byEdit.set(key, [...(byEdit.get(key) ?? []), file]);
    }
  }
  return [...byEdit.values()]
    .filter((group) => group.length >= SAME_EDIT_MIN)
    .sort((left, right) => right.length - left.length);
};

export const changeGroupsOf = ({ files }: Params): ReadonlyArray<ChangeGroup> => {
  const generated = files.filter((file) => fileKindOf(file.path) === 'generated');
  const authored = files.filter((file) => fileKindOf(file.path) !== 'generated');
  const moved = authored.filter((file) => isOnlyMoved({ file }));
  const edited = authored.filter((file) => !isOnlyMoved({ file }));
  const same = sameEditsOf({ files: edited });
  const repeated = new Set(same.flat());
  const single = edited.filter((file) => !repeated.has(file));
  const byPath = ({ files: group }: Params): ReadonlyArray<FileDiff> =>
    [...group].sort((left, right) => left.path.localeCompare(right.path));
  const byWeight = ({ files: group }: Params): ReadonlyArray<FileDiff> =>
    [...byPath({ files: group })].sort(
      (left, right) => weightOf({ file: right }) - weightOf({ file: left }),
    );
  const ofKind = ({ kind }: KindParams): ReadonlyArray<FileDiff> =>
    single.filter((file) => GROUP_OF_KIND[fileKindOf(file.path)] === kind);
  const groups: ReadonlyArray<ChangeGroup> = [
    {
      id: 'code',
      kind: 'code',
      label: LABEL.code,
      files: byWeight({ files: ofKind({ kind: 'code' }) }),
    },
    {
      id: 'tests',
      kind: 'tests',
      label: LABEL.tests,
      files: byWeight({ files: ofKind({ kind: 'tests' }) }),
    },
    ...same.map((group, index) => ({
      id: `same:${index}`,
      kind: 'same' as const,
      label: LABEL.same,
      files: byPath({ files: group }),
    })),
    {
      id: 'config',
      kind: 'config',
      label: LABEL.config,
      files: byPath({ files: ofKind({ kind: 'config' }) }),
    },
    { id: 'moved', kind: 'moved', label: LABEL.moved, files: byPath({ files: moved }) },
    {
      id: 'generated',
      kind: 'generated',
      label: LABEL.generated,
      files: byPath({ files: generated }),
    },
  ];
  return groups
    .filter((group) => group.files.length > 0)
    .map((group) => ({ ...group, id: `${GROUP_ID_PREFIX}${group.id}` }));
};
