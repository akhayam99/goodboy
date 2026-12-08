import { SelectableRow, StatusMark, TruncatedText, type StatusMarkSpec } from '@goodboy/ui';
import { brandId, type Session, type SessionId } from '@goodboy/types';
import { useAppStore, useSessionStageInfo } from '../../../../store';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { attentionMarkOf } from '../../../session/attentionMarkOf';
import { attentionPlace } from '../../../session/attentionPlace';
import { attentionWordsOf } from '../../../session/session-stage';

type Props = {
  readonly session: Session;
};

export const BeforeCallRow = ({ session }: Props) => {
  const info = useSessionStageInfo(session);
  const { attention } = info;
  const words =
    attention === null ? info.reason : attentionWordsOf({ reason: attention, counts: info });
  const mark: StatusMarkSpec =
    attention === null ? { kind: 'dot', tone: 'warning' } : attentionMarkOf({ reason: attention });
  const title = sessionTitle({ session });
  const sessionId = brandId<SessionId>({ value: session.id });

  return (
    <li data-before-call={sessionId} className="min-w-0">
      <SelectableRow
        selected={false}
        ariaLabel={`Open ${title}`}
        className="min-h-7 min-w-0 items-center gap-tight px-2 text-meta text-foreground"
        onClick={() => {
          const state = useAppStore.getState();
          state.navigate({ to: attentionPlace({ state, sessionId, reason: attention }) });
        }}
      >
        <span className="inline-flex shrink-0 text-faint-foreground">
          <StatusMark mark={mark} />
        </span>
        <TruncatedText className="min-w-0 flex-1">
          {joinFacts({ facts: [title, words] })}
        </TruncatedText>
      </SelectableRow>
    </li>
  );
};
