import { SelectableRow, StatusMark, TruncatedText } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { useHasAnswerDraft } from '../../context/questionCardSurfaces';
import { attentionMarkOf } from '../../session/attentionMarkOf';
import { useWaitingWho } from '../hooks/useWaitingWho';
import type { WaitingItem } from '../model/waitingOf';

type PickParams = {
  readonly item: WaitingItem;
};

type Props = {
  readonly item: WaitingItem;
  readonly isOpen: boolean;
  readonly onPick: (params: PickParams) => void;
};

export const WaitingRow = ({ item, isOpen, onPick }: Props) => {
  const who = useWaitingWho({ item });
  const hasDraft = useHasAnswerDraft({ questionId: item.questionId });
  const hasFailed = useAppStore(
    (store) => item.questionId !== null && store.failedAnswers[item.questionId] !== undefined,
  );
  const state = hasFailed ? 'Not sent' : hasDraft ? 'Draft' : isOpen ? 'Open' : null;
  return (
    <li className="flex min-w-0">
      <SelectableRow
        selected={isOpen}
        {...(isOpen && { ariaCurrent: 'true' as const })}
        ariaLabel={[who, item.title, state].filter((part) => part !== null).join(', ')}
        dataAttributes={{ 'data-waiting-row': item.sessionId }}
        onClick={() => onPick({ item })}
        className="grid h-9 min-w-0 grid-cols-[16px_minmax(0,148px)_minmax(0,1fr)_auto] items-center gap-tight px-3 data-[selected=true]:bg-hover data-[selected=true]:font-normal data-[selected=true]:hover:bg-hover"
      >
        <StatusMark mark={attentionMarkOf({ reason: item.reason })} />
        <TruncatedText className="min-w-0 text-ui text-foreground">{who}</TruncatedText>
        <span className="flex min-w-0">
          <span dir="auto" className="flex min-w-0">
            <TruncatedText className="min-w-0 text-ui text-muted-foreground">
              {item.title}
            </TruncatedText>
          </span>
        </span>
        <span className="text-meta text-faint-foreground">{state}</span>
      </SelectableRow>
    </li>
  );
};
