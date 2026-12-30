import type { SlackIntegrationBinding, TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { IconButton, SearchField, useEscapeLayer } from '@goodboy/ui';
import { Search } from '@goodboy/ui/icons';
import { useMemo, useState } from 'react';
import { useNow } from '../../../../shared/hooks/useNow';
import { useAppStore } from '../../../../store';
import { useTeamActions } from '../../hooks/useTeamActions';
import { useTeamKeys } from '../../hooks/useTeamKeys';
import { useTeamOnScreen } from '../../hooks/useTeamOnScreen';
import { useTeamSelection } from '../../hooks/useTeamSelection';
import { useTeamWords } from '../../hooks/useTeamWords';
import type { TeamRow } from '../../rows/teamRowTypes';
import { teamReadingOf } from '../../rows/teamReadingOf';
import { isTeamChannelFollowed } from '../../view/isTeamChannelFollowed';
import { teamBoardOf } from '../../view/teamBoardOf';
import { TeamHome } from '../TeamHome';
import { TeamReader } from '../TeamReader';
import { TeamChannelsButton } from './TeamChannelsButton';
import { TeamPane } from './TeamPane';
import { TeamProblem } from './TeamProblem';
import { TeamReading } from './TeamReading';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
  readonly asked: TeamThreadKey | null;
};

const NO_ROWS: ReadonlyArray<TeamRow> = [];

export const TeamBoardPage = ({ workspaceId, slack, asked }: Props) => {
  const feed = useAppStore((state) => state.teamFeeds[workspaceId] ?? null);
  const failure = useAppStore((state) => state.teamFailures[workspaceId] ?? null);
  const words = useTeamWords({ workspaceId, isConnected: true });
  const now = useNow(60_000);
  const [search, setSearch] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const actions = useTeamActions();
  const rows = feed?.rows ?? NO_ROWS;
  const selection = useTeamSelection({ rows, asked });
  useTeamOnScreen({ workspaceId, thread: selection.thread });
  const { config } = slack;
  const board = useMemo(
    () =>
      feed === null || words === null
        ? null
        : teamBoardOf({
            channels: feed.channels,
            rows: feed.rows,
            words,
            isFollowed: ({ channel }) => isTeamChannelFollowed({ config, channel }),
            search: search ?? '',
            now,
          }),
    [feed, words, config, search, now],
  );
  useEscapeLayer(() => setSearch(null), search !== null && selection.thread === null);
  useTeamKeys({
    workspaceId,
    board,
    selection,
    actions,
    cursor,
    onCursor: setCursor,
    onSearch: () => setSearch((current) => current ?? ''),
  });

  if (selection.thread !== null && words !== null) {
    return (
      <TeamReader
        workspaceId={workspaceId}
        thread={selection.thread}
        selection={selection}
        words={words}
        now={now}
        actions={actions}
      />
    );
  }
  const followed = (feed?.channels ?? []).filter((channel) =>
    isTeamChannelFollowed({ config, channel }),
  );
  const reading = teamReadingOf({ channels: feed?.channels ?? [] });
  const isReading = feed !== null && !reading.isOver && reading.total > 0;
  return (
    <TeamPane
      workspaceId={workspaceId}
      badge={
        isReading ? (
          <span role="status" className="min-w-0 truncate text-meta text-muted-foreground">
            {`Reading ${reading.done} of ${reading.total}`}
          </span>
        ) : null
      }
      actions={
        <>
          <IconButton
            icon={Search}
            label="Search Team"
            aria-expanded={search !== null}
            onClick={() => setSearch((current) => (current === null ? '' : null))}
          />
          <TeamChannelsButton workspaceId={workspaceId} slack={slack} />
        </>
      }
      toolbar={
        search === null ? undefined : (
          <SearchField
            ariaLabel="Search threads by person, channel or word"
            placeholder="Person, channel or word"
            value={search}
            onChange={setSearch}
            autoFocus
          />
        )
      }
    >
      <TeamProblem workspaceId={workspaceId} failure={failure} channels={followed} />
      {board === null && failure === null ? <TeamReading /> : null}
      {board === null || feed === null ? null : (
        <TeamHome
          workspaceId={workspaceId}
          board={board}
          reach={feed.reach}
          words={words}
          now={now}
          isOver={reading.isOver}
          isSearching={(search ?? '').trim() !== ''}
          cursor={cursor}
          leftKey={selection.leftKey}
          actions={actions}
          onOpen={selection.open}
        />
      )}
    </TeamPane>
  );
};
