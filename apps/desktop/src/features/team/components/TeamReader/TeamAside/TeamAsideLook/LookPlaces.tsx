import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useState } from 'react';
import type { BugPlace } from '../../../../bug/bugLookTypes';
import { bugPlaceNameOf } from '../../../../bug/bugPlaceNameOf';
import { LookPlace } from './LookPlace';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly places: ReadonlyArray<BugPlace>;
};

const FIRST = 3;

export const LookPlaces = ({ workspaceId, places }: Props) => {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? places : places.slice(0, FIRST);
  const isOneProject = new Set(places.map(({ root }) => root)).size === 1;
  return (
    <div className="flex min-w-0 flex-col items-start">
      <ul className="flex w-full min-w-0 flex-col gap-1">
        {shown.map((place) => (
          <LookPlace
            key={bugPlaceNameOf({ place })}
            workspaceId={workspaceId}
            place={place}
            isProjectNamed={!isOneProject}
          />
        ))}
      </ul>
      {places.length > FIRST ? (
        <Button
          size="sm"
          variant="quiet"
          isFlush
          aria-expanded={isAll}
          onClick={() => setIsAll((wasAll) => !wasAll)}
        >
          {isAll ? 'Show fewer' : `${places.length - FIRST} more`}
        </Button>
      ) : null}
    </div>
  );
};
