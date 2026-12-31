import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { TeamReactionRefusedParams } from '../../../../store/slices/team/types';
import { TEAM_TALK } from '../../rows/TEAM_TALK';
import type { teamBlocksOf } from '../../view/teamBlocksOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamMessage } from './TeamMessage';
import { TeamThreadRule } from './TeamThreadRule';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly blocks: ReturnType<typeof teamBlocksOf>;
  readonly words: TeamWords;
  readonly now: number;
  readonly onReacted: () => void;
  readonly onRefusal: (params: TeamReactionRefusedParams) => void;
  readonly onWhole: () => void;
};

const EARLIER_MESSAGES = { one: 'earlier message', many: 'earlier messages' };
const EARLIER_REPLIES = { one: 'earlier reply', many: 'earlier replies' };

export const TeamThreadBlocks = ({
  workspaceId,
  thread,
  blocks,
  words,
  now,
  onReacted,
  onRefusal,
  onWhole,
}: Props) => {
  const earlier = thread.threadTs === TEAM_TALK ? EARLIER_MESSAGES : EARLIER_REPLIES;
  return blocks.map((block) => {
    if (block.kind === 'message') {
      return (
        <TeamMessage
          key={block.message.ts}
          workspaceId={workspaceId}
          thread={thread}
          message={block.message}
          isJoined={block.isJoined}
          words={words}
          now={now}
          onReacted={onReacted}
          onRefusal={onRefusal}
        />
      );
    }
    return block.kind === 'new' ? (
      <TeamThreadRule key="new" label="New" tone="new" />
    ) : (
      <TeamThreadRule
        key={`earlier-${block.key}`}
        label={countNoun({ count: block.count, ...earlier })}
        onOpen={onWhole}
      />
    );
  });
};
