import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { useEscapeLayer } from '@goodboy/ui';
import type { TeamActions } from '../../hooks/useTeamActions';
import type { TeamSelection } from '../../hooks/useTeamSelection';
import type { TeamGroupKey } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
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
  readonly channelName: string;
};

const readerListLabelOf = ({ group, channelName }: LabelParams): string => {
  if (group === 'forYou') {
    return 'For you';
  }
  return group === 'later' ? 'Later' : `#${channelName}`;
};

export const TeamReader = ({ workspaceId, thread, selection, words, now, actions }: Props) => {
  const { group, listed, replyAsks, open, leave, close } = selection;
  useEscapeLayer(close);
  const openKey = teamRowKeyOf(thread);
  const at = listed.findIndex((row) => teamRowKeyOf(row) === openKey);
  const channelName = words.channelNames.get(thread.channelId) ?? '';
  return (
    <div data-team-reader="" className="flex h-full min-h-0 min-w-0 flex-1">
      <TeamReaderList
        label={readerListLabelOf({ group, channelName })}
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
