import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { TeamActions } from '../../hooks/useTeamActions';
import type { TeamSelection } from '../../hooks/useTeamSelection';
import { teamReadingOf } from '../../rows/teamReadingOf';
import type { TeamGroupKey } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { useTeamAside } from '../../hooks/useTeamAside';
import { teamSpotOf, type TeamSpot } from '../../view/teamSpotOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamReaderList } from './TeamReaderList';
import { TeamReaderPane } from './TeamReaderPane';

const ONE_PAGE_BELOW = 720;
const LIST_GOES_BELOW = 1_100;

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
  const { group, listed, heldTs, replyAsks, askAsks, lookAsks, open, leave, close } = selection;
  const aside = useTeamAside({ workspaceId, thread });
  const { ref, width } = useElementWidth();
  const isAllRead = useAppStore((state) => {
    const feed = state.teamFeeds[workspaceId];
    return feed != null && teamReadingOf({ channels: feed.channels }).isOver;
  });
  const openKey = teamRowKeyOf(thread);
  const row = listed.find((known) => teamRowKeyOf(known) === openKey) ?? null;
  const spot = teamSpotOf({ channelId: thread.channelId, words });
  return (
    <div
      ref={ref}
      data-team-reader=""
      className="@container/team flex h-full min-h-0 min-w-0 flex-1"
    >
      <TeamReaderList
        label={readerListLabelOf({ group, spot })}
        rows={listed}
        group={group ?? 'forYou'}
        heldTs={heldTs}
        isAllRead={isAllRead}
        openKey={openKey}
        words={words}
        now={now}
        isAsideOpen={aside.isOpen}
        isShown={width === null || width >= (aside.isOpen ? LIST_GOES_BELOW : ONE_PAGE_BELOW)}
        onOpen={open}
        onBack={close}
      />
      <TeamReaderPane
        key={openKey}
        workspaceId={workspaceId}
        thread={thread}
        row={row}
        words={words}
        now={now}
        replyAsks={replyAsks}
        askAsks={askAsks}
        lookAsks={lookAsks}
        aside={aside}
        isNarrow={width === null ? null : width < ONE_PAGE_BELOW}
        actions={actions}
        onLeave={leave}
        onBack={close}
      />
    </div>
  );
};
