import type { WorkspaceId } from '@goodboy/types';
import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { TeamChannelRows } from '../../rows/teamChannelsOf';
import type { TeamOpen } from '../../view/teamGroupTypes';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamChannelSection } from './TeamChannelSection';
import { TeamQuietChannels } from './TeamQuietChannels';
import { TeamRightsLine } from './TeamRightsLine';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly busy: ReadonlyArray<TeamChannelRows>;
  readonly quiet: ReadonlyArray<TeamChannelRows>;
  readonly words: TeamWords;
  readonly now: number;
  readonly isOver: boolean;
  readonly isPublicOnly: boolean;
  readonly cursor: string | null;
  readonly onOpen: TeamOpen;
};

export const TeamChannels = ({
  workspaceId,
  busy,
  quiet,
  words,
  now,
  isOver,
  isPublicOnly,
  cursor,
  onOpen,
}: Props) => {
  const shown = isOver
    ? busy
    : busy.filter((entry) => entry.rows.length > 0 || entry.channel.failure !== null);
  return (
    <section aria-label="Channels" className="flex min-w-0 flex-col gap-default">
      <ZoneHead title="Channels" count={null} />
      {shown.map((entry) => (
        <TeamChannelSection
          key={entry.channel.channelId}
          workspaceId={workspaceId}
          entry={entry}
          words={words}
          now={now}
          cursor={cursor}
          onOpen={onOpen}
        />
      ))}
      {isOver && quiet.length > 0 ? <TeamQuietChannels quiet={quiet} onOpen={onOpen} /> : null}
      {isPublicOnly ? <TeamRightsLine workspaceId={workspaceId} /> : null}
    </section>
  );
};
