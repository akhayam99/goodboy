import type { ComponentProps, RefCallback } from 'react';
import { DiffFile } from './DiffFile';
import { GroupCard } from './GroupCard';
import { OpenGroupLine } from './OpenGroupLine';
import type { DiffGroups } from './types';

type RefOfPath = (path: string) => RefCallback<HTMLElement>;

type Props = Omit<ComponentProps<typeof DiffFile>, 'registerRef'> & {
  readonly groups: DiffGroups | null;
  readonly refOf: RefOfPath;
};

export const GroupedFile = ({ groups, refOf, ...rest }: Props) => {
  const { file, viewedState, onToggleViewed, isReadOnly } = rest;
  const unit = groups?.units.get(file.path);
  if (groups !== null && unit !== undefined) {
    return (
      <GroupCard
        unit={unit}
        isOpen={groups.openIds.has(unit.group.id)}
        viewedState={viewedState}
        onToggleViewed={isReadOnly ? null : onToggleViewed}
        onToggleOpen={groups.onToggleOpen}
        registerRef={refOf}
      />
    );
  }
  const opened = groups?.openAt.get(file.path);
  return (
    <>
      {groups === null || opened === undefined ? null : (
        <OpenGroupLine group={opened} onToggleOpen={groups.onToggleOpen} />
      )}
      <DiffFile {...rest} registerRef={refOf(file.path)} />
    </>
  );
};
