import type { AgentId } from '@goodboy/types';
import { ICON_SIZE, InteractiveRow, TruncatedText } from '@goodboy/ui';
import { CornerDownRight } from '@goodboy/ui/icons';
import type { SentWork } from '../sentWorkOf';

type Props = {
  readonly work: SentWork;
  readonly onOpen: (agentId: AgentId) => void;
};

export const SentWorkLine = ({ work, onOpen }: Props) => (
  <div data-sent-work="" className="min-w-0">
    <InteractiveRow
      label={`Open ${work.name}, sent more work: ${work.task}`}
      isSelected={false}
      onOpen={() => onOpen(work.agentId)}
      radius="md"
    >
      <span className="flex min-w-0 items-center gap-tight text-meta text-muted-foreground">
        <CornerDownRight size={ICON_SIZE.row} aria-hidden className="shrink-0" />
        <span className="shrink-0">
          Sent more work to <span className="text-foreground">{work.name}</span>
        </span>
        <TruncatedText className="min-w-0 flex-1 text-faint-foreground" tooltip={work.task}>
          {work.task}
        </TruncatedText>
      </span>
    </InteractiveRow>
  </div>
);
