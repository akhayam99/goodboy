import type { FileDiff } from '@goodboy/types';
import type { ChangeGroup } from './changeGroupsOf';

type Params = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly groups: ReadonlyArray<ChangeGroup>;
  readonly openIds: ReadonlySet<string>;
  readonly alonePaths: ReadonlySet<string>;
};

type GroupParams = {
  readonly group: ChangeGroup;
};

export type DiffUnit = {
  readonly group: ChangeGroup;
  readonly members: ReadonlyArray<FileDiff>;
};

export type DiffSteps = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly units: ReadonlyMap<string, DiffUnit>;
  readonly leadOf: ReadonlyMap<string, string>;
  readonly openAt: ReadonlyMap<string, ChangeGroup>;
};

const isCard = ({ group }: GroupParams): boolean => group.kind === 'same' || group.kind === 'moved';

export const diffStepsOf = ({ files, groups, openIds, alonePaths }: Params): DiffSteps => {
  const units = new Map<string, DiffUnit>();
  const leadOf = new Map<string, string>();
  const openAt = new Map<string, ChangeGroup>();
  for (const group of groups) {
    if (!isCard({ group })) {
      continue;
    }
    const [first] = group.files;
    if (group.kind === 'same' && openIds.has(group.id) && first !== undefined) {
      openAt.set(first.path, group);
      continue;
    }
    const members = group.files.filter((file) => !alonePaths.has(file.path));
    const lead = members[0];
    if (lead === undefined) {
      continue;
    }
    units.set(lead.path, { group, members });
    for (const member of members) {
      leadOf.set(member.path, lead.path);
    }
  }
  return {
    files: files.filter((file) => (leadOf.get(file.path) ?? file.path) === file.path),
    units,
    leadOf,
    openAt,
  };
};
