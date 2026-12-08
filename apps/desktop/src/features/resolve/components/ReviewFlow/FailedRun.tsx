import { useMemo } from 'react';
import { CircleAlert, RefreshCw, SquareTerminal } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, KeyHint, FOCUS_RING, cn } from '@goodboy/ui';
import type { ResolveAttempt, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useTranscript } from '../../../../store/slices/transcripts/selectors';
import { NEEDS_RUN_REASON } from '../../needsRunReason';

import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { reduceTranscript } from '../../../chat/utils/transcript-items';
import { modelLabel } from '../../../chat/utils/chat-constants';
import type { ResolvedAction, ReviewCommentActionTarget } from '../../../actions/types';
import { FAILED_RUN_COPY, failedVerbOf } from '../../failedRunCopy';
import { FIX_RUN_THREAD_COPY, REPLY_NOTE_COPY } from '../../reviewFlowCopy';
import { lastRunStep } from '../../lastRunStep';
import type { ResolveRowState } from '../../resolveRowState';
import { DraftRoutingBody } from './DraftRoutingBody';
import { NeedsRunNote } from './NeedsRunNote';
import { ThreadOverflowMenu } from './ThreadOverflowMenu';

type Props = {
  readonly sessionId: SessionId;
  readonly target: ReviewCommentActionTarget;
  readonly attempt: ResolveAttempt | null;
  readonly rowState: ResolveRowState;
  readonly actions: ReadonlyArray<ResolvedAction>;
  readonly isHintOpen: boolean;
  readonly isModelOpen: boolean;
  readonly isBusy: boolean;
  readonly onTryAgain: () => void;
  readonly onStartOver: () => void;
  readonly onToggleModel: () => void;
  readonly onRun: (actionId: string) => void;
};

const KEPT_IN_MENU: ReadonlyArray<string> = [
  'reviewComment.reply',
  'reviewComment.skip',
  'reviewComment.transcript',
];

const RUN_ONLY_IN_MENU: ReadonlyArray<string> = [
  'reviewComment.anotherModel',
  'reviewComment.edit',
];

const NEEDS_RUN_MENU: ReadonlyArray<string> = [
  'reviewComment.retryFix',
  'reviewComment.edit',
  'reviewComment.startOver',
  'reviewComment.transcript',
];

export const FailedRun = ({
  sessionId,
  target,
  attempt,
  rowState,
  actions,
  isHintOpen,
  isModelOpen,
  isBusy,
  onTryAgain,
  onStartOver,
  onToggleModel,
  onRun,
}: Props) => {
  const needsRunFound = useAppStore((state) =>
    NEEDS_RUN_REASON.reasonOf({
      stateReason:
        state.sessionResolveQueueItems[sessionId]?.find(
          (entry) => entry.thread.threadId === target.threadId,
        )?.thread.stateReason ?? null,
    }),
  );
  const transcript = useTranscript(attempt?.agentId ?? null);
  const step = useMemo(() => lastRunStep({ items: reduceTranscript(transcript) }), [transcript]);
  const isRun = rowState.failedStep === 'run' || rowState.failedStep === null;
  const openAction = actions.find((action) => action.id === 'reviewComment.openOnGithub');
  const OpenLogo = openAction?.icon;
  const canRetryReply = actions.some((action) => action.id === 'reviewComment.postReplyNow');
  const canOpenTranscript = actions.some((action) => action.id === 'reviewComment.transcript');
  const sentence = rowState.sentence;
  const failedOn = attempt === null ? null : modelLabel(attempt.model);

  const omitted = actions
    .filter(
      (action) =>
        !KEPT_IN_MENU.includes(action.id) && !(isRun && RUN_ONLY_IN_MENU.includes(action.id)),
    )
    .map((action) => action.id);
  const menu = (
    <ThreadOverflowMenu target={target} label={FAILED_RUN_COPY.moreActions} omit={omitted} />
  );

  if (needsRunFound !== null) {
    return (
      <NeedsRunNote
        sentence={sentence}
        found={needsRunFound}
        canOpenTranscript={canOpenTranscript}
        onOpenTranscript={() => onRun('reviewComment.transcript')}
        menu={
          <ThreadOverflowMenu
            target={target}
            label={FAILED_RUN_COPY.moreActions}
            omit={actions
              .filter((action) => !NEEDS_RUN_MENU.includes(action.id))
              .map((action) => action.id)}
          />
        }
      />
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-default">
      <div className="flex min-w-0 flex-col gap-2 rounded-lg bg-subtle px-4 py-2 text-meta text-foreground">
        <p className="flex min-w-0 items-start gap-2">
          <CircleAlert
            size={ICON_SIZE.control}
            aria-hidden
            className="mt-0.5 shrink-0 text-danger"
          />
          {sentence}
        </p>
        {isRun && step !== null && (
          <p className="flex min-w-0 items-center gap-2 pl-6 text-muted-foreground">
            <SquareTerminal size={ICON_SIZE.control} aria-hidden className="shrink-0" />
            <span className="min-w-0 truncate font-mono">
              {step.command} · {step.result}
            </span>
            {canOpenTranscript && (
              <button
                type="button"
                onClick={() => onRun('reviewComment.transcript')}
                className={cn(
                  'ml-auto shrink-0 rounded-sm text-foreground underline-offset-2 hover:underline',
                  FOCUS_RING,
                )}
              >
                {FAILED_RUN_COPY.openTranscript}
              </button>
            )}
          </p>
        )}
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {isRun ? (
          <>
            {!isHintOpen && (
              <Button size="sm" variant="secondary" isBusy={isBusy} onClick={onTryAgain}>
                <RefreshCw size={ICON_SIZE.control} aria-hidden />
                {FIX_RUN_THREAD_COPY.retry}
                <KeyHint keys={shortcutGlyphs('review.fix')} />
              </Button>
            )}
            <Button size="sm" variant="ghost" isBusy={isBusy} onClick={onStartOver}>
              {FIX_RUN_THREAD_COPY.startOver}
            </Button>
          </>
        ) : (
          <>
            {rowState.action === 'open_github' && rowState.failedStep !== null && (
              <Button
                size="sm"
                variant="primary"
                isBusy={isBusy}
                aria-label={openAction?.ariaLabel ?? undefined}
                onClick={() => onRun('reviewComment.openOnGithub')}
              >
                {OpenLogo === undefined ? null : <OpenLogo size={ICON_SIZE.control} aria-hidden />}
                {failedVerbOf({ action: rowState.action })}
              </Button>
            )}
            {canRetryReply && (
              <Button
                size="sm"
                variant="primary"
                isBusy={isBusy}
                onClick={() => onRun('reviewComment.postReplyNow')}
              >
                {REPLY_NOTE_COPY.retry}
              </Button>
            )}
          </>
        )}
        {menu}
      </div>

      {isRun && <p className="text-meta text-faint-foreground">{FIX_RUN_THREAD_COPY.retryHint}</p>}

      {isRun && isModelOpen && (
        <section
          aria-label={FAILED_RUN_COPY.modelList}
          className="flex min-w-0 flex-col gap-1 rounded-lg bg-subtle py-2"
        >
          <p className="px-3 text-meta text-muted-foreground">
            {failedOn === null
              ? FAILED_RUN_COPY.modelList
              : `${failedOn} ${FAILED_RUN_COPY.usedAndFailed}`}
          </p>
          <DraftRoutingBody sessionId={sessionId} onClose={onToggleModel} />
        </section>
      )}
    </div>
  );
};
