import type { AgentId, SessionId } from '@goodboy/types';
import { ICON_SIZE, InteractiveRow, TruncatedText } from '@goodboy/ui';
import { CornerDownRight } from '@goodboy/ui/icons';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import type { SentWork } from '../sentWorkOf';

type Props = {
  readonly sessionId: SessionId;
  readonly work: SentWork;
  readonly onOpen: (agentId: AgentId) => void;
};

export const SentWorkLine = ({ sessionId, work, onOpen }: Props) => (
  <div data-sent-work="" className="min-w-0">
    <ObjectMenuTrigger
      target={{ kind: 'agent', sessionId, agentId: work.agentId }}
      anchorKey={`sent-work:${work.agentId}`}
    >
      {(menu) => (
        <InteractiveRow
          label={`Open ${work.name}, sent more work: ${work.task}`}
          isSelected={false}
          onOpen={() => onOpen(work.agentId)}
          radius="md"
          menu={menu}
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
      )}
    </ObjectMenuTrigger>
  </div>
);
