import type { WorkspaceId } from '@goodboy/types';
import { TruncatedText } from '@goodboy/ui';
import { formatDate } from '../../../../../../shared/utils/time/formatDate';
import { bugPlaceNameOf } from '../../../../bug/bugPlaceNameOf';
import type { BugPlace } from '../../../../bug/bugLookTypes';
import { SHORT_SHA } from '../../../../bug/SHORT_SHA';
import { openAnswerFile } from '../../../../work/openAnswerFile';
import { TeamAsideLink } from '../TeamAsideLink';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly place: BugPlace;
  readonly isProjectNamed: boolean;
};

type ChangeParams = Pick<BugPlace, 'change'>;

const NOT_COMMITTED = 'Not committed yet';

const changeLineOf = ({ change }: ChangeParams): string | null => {
  if (change === null) {
    return null;
  }
  if (change.kind === 'local') {
    return NOT_COMMITTED;
  }
  const { author, changedAt, sha, subject } = change;
  return [author, formatDate({ at: changedAt * 1000 }), sha.slice(0, SHORT_SHA), subject]
    .filter((part) => part !== '')
    .join(', ');
};

export const LookPlace = ({ workspaceId, place, isProjectNamed }: Props) => {
  const { project, root, path, line, change } = place;
  const fullName = bugPlaceNameOf({ place });
  const changed = changeLineOf({ change });
  return (
    <li className="flex min-w-0 flex-col">
      <span className="min-w-0 break-words text-ui">
        <TeamAsideLink
          text={fullName.slice(fullName.lastIndexOf('/') + 1)}
          fullText={fullName}
          look="word"
          onOpen={() => void openAnswerFile({ workspaceId, file: { root, path, line: line ?? 1 } })}
        />
        {isProjectNamed ? ` in ${project}` : null}
      </span>
      {changed === null ? null : (
        <TruncatedText className="text-meta text-muted-foreground">{changed}</TruncatedText>
      )}
    </li>
  );
};
