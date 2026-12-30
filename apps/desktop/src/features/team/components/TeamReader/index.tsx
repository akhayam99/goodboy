import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import type { TeamActions } from '../../hooks/useTeamActions';
import type { TeamSelection } from '../../hooks/useTeamSelection';
import type { TeamGroupKey } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import { teamSpotOf, type TeamSpot } from '../../view/teamSpotOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamReaderList } from './TeamReaderList';
import { TeamReaderPane } from './TeamReaderPane';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly selection: TeamSelection;
  readonly words: TeamWords;
  readonly now: number;
  readonly actions: TeamActions;
};

type LabelParams = {
  readonly group: TeamGroupKey | null;
  readonly spot: TeamSpot;
};

const readerListLabelOf = ({ group, spot }: LabelParams): string => {
  if (group === 'forYou') {
    return 'For you';
  }
  if (group === 'talks') {
    return 'Direct messages';
  }
  return group === 'later' ? 'Later' : spot.label;
};

export const TeamReader = ({ workspaceId, thread, selection, words, now, actions }: Props) => {
  const { group, listed, replyAsks, open, leave, close } = selection;
  const openKey = teamRowKeyOf(thread);
  const at = listed.findIndex((row) => teamRowKeyOf(row) === openKey);
  const spot = teamSpotOf({ channelId: thread.channelId, words });
  return (
    <div data-team-reader="" className="flex h-full min-h-0 min-w-0 flex-1">
      <TeamReaderList
        label={readerListLabelOf({ group, spot })}
        position={at >= 0 && listed.length > 1 ? `${at + 1} of ${listed.length}` : null}
        rows={listed}
        group={group ?? 'forYou'}
        openKey={openKey}
        words={words}
        now={now}
        onOpen={open}
        onBack={close}
      />
      <TeamReaderPane
        key={openKey}
        workspaceId={workspaceId}
        thread={thread}
        row={listed[at] ?? null}
        words={words}
        now={now}
        replyAsks={replyAsks}
        actions={actions}
        onLeave={leave}
        onBack={close}
      />
    </div>
  );
};
