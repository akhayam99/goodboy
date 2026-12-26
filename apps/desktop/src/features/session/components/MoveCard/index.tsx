import { useState } from 'react';
import { CircleAlert } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, tintClasses, TruncatedText } from '@goodboy/ui';
import { useNow } from '../../../../shared/hooks/useNow';
import type { SessionId } from '@goodboy/types';
import type { ActionCardModel } from '../../central/next/actionCardsOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import { useAppStore } from '../../../../store';
import { SendToLeadButton } from '../../../work/sendToLead/SendToLeadButton';
import { moveMarkOf } from '../../central/next/moveMarkOf';
import { needsYouLinesOf } from '../../central/next/needsYouLinesOf';
import { MoveEvidenceChips } from './MoveEvidenceChips';
import { MoveVerb } from './MoveVerb';
import type { NeedLook } from './needLook';
import { NeedsYouTile } from './NeedsYouTile';
import { SentToLeadRow } from '../../../work/sendToLead/SentToLeadRow';
import { sentViewOf } from './sentViewOf';
import { lockedVerbOf } from './lockedVerbOf';
import { useMoveLeadSend } from './useMoveLeadSend';

type Props = {
  readonly sessionId: SessionId;
  readonly card: ActionCardModel;
  readonly actionsFor: ActionCardActions['actionsFor'];
  readonly density: 'needs' | 'row';
  readonly isPrimary: boolean;
  readonly isGone: boolean;
  readonly project: string | null;
  readonly look?: NeedLook;
};

export const MoveCard = ({
  sessionId,
  card,
  actionsFor,
  density,
  isPrimary,
  isGone,
  project,
  look = 'row',
}: Props) => {
  const acts = actionsFor({ card });
  const { failure, stop: cardStop = null } = acts;
  const main = lockedVerbOf({ verb: acts.main, isGone });
  const second = lockedVerbOf({ verb: acts.second, isGone });
  const stop = card.source.kind === 'suggestion' ? lockedVerbOf({ verb: cardStop, isGone }) : null;
  const why = card.reason ?? card.detail;
  const mark = moveMarkOf({ card });
  const now = useNow(30_000);
  const leadSend = useMoveLeadSend({ sessionId, card });
  const sentKey = leadSend === null ? card.id : `${card.id}|${leadSend.identity}`;
  const sent = useAppStore((state) => state.sentToLead[sentKey]);
  const [editNote, setEditNote] = useState<string | null>(null);
  const onEdit = async () => {
    if (sent === undefined) {
      return;
    }
    await useAppStore.getState().undoSendToLead({ key: sentKey });
    if (useAppStore.getState().sentToLead[sentKey] === undefined) {
      setEditNote(sent.note);
    }
  };
  const sentView = sentViewOf({ entry: sent });
  if (sent !== undefined && sentView === 'quiet') {
    return (
      <div data-move={card.id} data-move-density={density} className="flex min-w-0 flex-col">
        <SentToLeadRow entry={sent} onEdit={() => void onEdit()} />
      </div>
    );
  }
  const sentLine =
    sent !== undefined && sentView === 'line' ? (
      <SentToLeadRow entry={sent} onEdit={() => void onEdit()} />
    ) : null;
  const restVariant = density === 'needs' ? 'quiet' : 'secondary';
  const verbs = (
    <span className="flex shrink-0 items-center gap-tight">
      {leadSend === null || sent !== undefined ? null : (
        <SendToLeadButton
          cardKey={sentKey}
          send={leadSend}
          variant={restVariant}
          editNote={editNote}
        />
      )}
      {stop === null ? null : (
        <MoveVerb
          verb={stop}
          cardId={card.id}
          cardTitle={card.title}
          variant={restVariant}
          isMain={false}
        />
      )}
      {main === null ? null : (
        <MoveVerb
          verb={main}
          cardId={card.id}
          cardTitle={card.title}
          variant={isPrimary ? 'primary' : restVariant}
          isMain
        />
      )}
      {second === null || density === 'row' ? null : (
        <MoveVerb
          verb={second}
          cardId={card.id}
          cardTitle={card.title}
          variant={restVariant}
          isMain={false}
        />
      )}
    </span>
  );
  const failureLine =
    failure === null ? null : (
      <span role="alert" className="flex min-w-0 items-center gap-1 text-meta text-foreground">
        <CircleAlert size={ICON_SIZE.control} aria-hidden className="shrink-0 text-danger" />
        <TruncatedText className="min-w-0">{failure}</TruncatedText>
      </span>
    );
  if (density === 'row') {
    return (
      <div
        data-move={card.id}
        data-sent-key={sentKey}
        data-move-density="row"
        data-move-primary={isPrimary ? '' : undefined}
        className="flex min-w-0 flex-col gap-1"
      >
        <div className="flex min-h-10 min-w-0 items-center gap-default">
          <mark.icon
            size={ICON_SIZE.notice}
            aria-hidden
            data-move-icon=""
            className={cn(
              'shrink-0',
              mark.tone === 'neutral' ? 'text-muted-foreground' : tintClasses(mark.tone).icon,
            )}
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <TruncatedText className="min-w-0 text-ui text-foreground">{card.title}</TruncatedText>
            {why === null || why === '' ? null : (
              <TruncatedText className="min-w-0 text-meta text-muted-foreground">
                {why}
              </TruncatedText>
            )}
          </span>
          {verbs}
        </div>
        {failureLine}
        {sentLine}
      </div>
    );
  }
  const lines = needsYouLinesOf({ card, project, now });
  return (
    <NeedsYouTile
      look={look}
      moveId={card.id}
      sentKey={sentKey}
      isPrimary={isPrimary}
      title={lines.title}
      meta={lines.meta}
      actions={verbs}
      below={
        <>
          <MoveEvidenceChips sessionId={sessionId} evidence={card.evidence} />
          {failureLine}
          {sentLine}
        </>
      }
    />
  );
};
