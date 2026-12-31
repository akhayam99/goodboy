import { cn, FieldError, Textarea, Tooltip } from '@goodboy/ui';
import { useEffect, useId, type Ref } from 'react';
import { ComposerSurface } from '../../../../shared/components/ComposerSurface';
import { eventMatches } from '../../../../shared/keyboard/dispatcher';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { isAttributionEnabled } from '../../../../shared/utils/attribution';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import type { SlackMendParams } from '../../../integrations/slack/slackRefusalTypes';
import { useOpenInSlack } from '../../hooks/useOpenInSlack';
import { useReplyFocus } from '../../hooks/useReplyFocus';
import { useThreadDraft } from '../../hooks/useThreadDraft';
import type { TeamSpot } from '../../view/teamSpotOf';
import { hasNewerMessages } from '../../work/hasNewerMessages';
import { hasOpenChoice } from '../../work/hasOpenChoice';
import type { TeamThreadText } from '../../work/teamChatTypes';
import { TeamAskButton } from './TeamAskButton';
import { TeamDraftHead } from './TeamDraftHead';
import { TeamReplyLocked } from './TeamReplyLocked';
import { TeamReplyNote } from './TeamReplyNote';
import { TeamReplySend } from './TeamReplySend';
import { TeamReplyVerbs } from './TeamReplyVerbs';
import { TeamWayLine } from './TeamWayLine';

type Props = TeamThreadText & {
  readonly spot: TeamSpot;
  readonly canDraft: boolean;
  readonly keyLimit: string | null;
  readonly isHidden: boolean;
  readonly isCalm: boolean;
  readonly isAskShown: boolean;
  readonly focusAsks: number;
  readonly askRef: Ref<HTMLButtonElement>;
  readonly onAsk: () => void;
  readonly onDraftAsked: () => void;
  readonly onMend: (params: SlackMendParams) => void;
  readonly onSent: () => void;
};

export const TeamReplyForm = ({
  workspaceId,
  thread,
  messages,
  words,
  spot,
  canDraft,
  keyLimit,
  isHidden,
  isCalm,
  isAskShown,
  focusAsks,
  askRef,
  onAsk,
  onDraftAsked,
  onMend,
  onSent,
}: Props) => {
  const place = { workspaceId, ...thread };
  const key = teamThreadKeyOf(place);
  const reply = useAppStore((state) => state.teamReplies[key] ?? null);
  const isSigning = useAppStore((state) =>
    isAttributionEnabled({ overrides: state.workspaceOverrides[workspaceId] }),
  );
  const writeTeamReply = useAppStore((state) => state.writeTeamReply);
  const undoTeamDraft = useAppStore((state) => state.undoTeamDraft);
  const sendTeamReply = useAppStore((state) => state.sendTeamReply);
  const openInSlack = useOpenInSlack({ workspaceId, thread });
  const drafting = useThreadDraft({ workspaceId, thread, messages, words });
  const takeTeamAsk = useAppStore((state) => state.takeTeamAsk);
  const isAsked = useAppStore((state) => state.teamAsks[workspaceId]?.key === key);
  const { press } = usePressed();
  const errorId = useId();
  const cursor = useReplyFocus({ focusAsks, isHidden });
  useEffect(() => {
    if (!isAsked || !canDraft || reply?.step === 'sending' || reply?.step === 'unsure') {
      return;
    }
    const ask = takeTeamAsk(place);
    if (ask === null) {
      return;
    }
    drafting.stop();
    drafting.write({ goal: ask.goal, turnId: ask.turnId });
    onDraftAsked();
  });
  const text = reply?.text ?? '';
  const draft = reply?.draft ?? null;
  const isEmpty = text.trim() === '';
  const isDrafting = drafting.line !== null;
  const isSending = reply?.step === 'sending';
  const isUnsure = reply?.step === 'unsure';
  const hasFailed = reply?.step === 'refused' || isUnsure;
  const refusal = reply?.refusal ?? null;
  const error = drafting.error ?? refusal?.text ?? null;
  const fix = refusal?.fix ?? (keyLimit === null || isUnsure || isSending ? null : 'let-it-reply');
  const isMendFirst = fix === 'let-it-reply';
  const canSendAgain = refusal === null || refusal.canSendAgain;
  const isChoiceLeft = draft !== null && hasOpenChoice({ text });
  const isBehind =
    draft !== null && !isEmpty && hasNewerMessages({ messages, readToTs: draft.readToTs });
  const canSend = !isEmpty && !isChoiceLeft;
  const isUntouched = reply === null && !isDrafting && error === null;
  const isLocked = isUntouched && keyLimit !== null;
  const isAtRest = isUntouched && !isLocked && !cursor.isFocused;
  const label = spot.isTalk ? `Reply to ${spot.label}` : `Reply in ${spot.label}`;

  const noteOf = (): string | null => {
    if (isDrafting) {
      return drafting.line;
    }
    if (isMendFirst && refusal === null) {
      return keyLimit;
    }
    if (isChoiceLeft) {
      return 'Fill in the brackets to send it';
    }
    return draft !== null && isSigning && !isEmpty ? 'Ends with "Written by Goodboy"' : null;
  };
  const canOffer = canDraft && !isDrafting && !isEmpty && reply?.step === 'writing';
  const wayOffer = canOffer ? (draft?.wayOffer ?? null) : null;
  const write = (): void => {
    cursor.focusField();
    drafting.write({ goal: null, turnId: null });
  };
  const writeLikeMe = (): void => {
    cursor.focusField();
    drafting.write({ goal: null, turnId: wayOffer?.turnId ?? null, isLearning: true });
  };
  const stop = (): void => {
    cursor.focusField();
    drafting.stop();
  };
  const undo = (): void => {
    stop();
    void undoTeamDraft(place);
  };
  const send = async (): Promise<void> => {
    if (isMendFirst) {
      onMend({ fix });
      return;
    }
    if (!canSend) {
      return;
    }
    drafting.stop();
    if (await cursor.keepField({ task: () => sendTeamReply(place) })) {
      onSent();
    }
  };
  const discard = (): void => {
    drafting.stop();
    writeTeamReply({ ...place, text: null });
    cursor.focusField();
  };
  return (
    <div
      className={cn(
        'flex min-w-0 gap-tight',
        isAtRest ? 'items-stretch @max-[380px]:flex-col-reverse' : 'flex-col-reverse items-end',
      )}
    >
      <ComposerSurface
        surfaceRef={cursor.boxRef}
        className={cn('w-full rounded-lg', isAtRest && 'flex-1')}
        onFocus={cursor.onFocus}
        onBlur={cursor.onBlur}
      >
        {isLocked ? (
          <TeamReplyLocked line={keyLimit} isCalm={isCalm} onMend={onMend} onOpen={openInSlack} />
        ) : (
          <>
            {draft === null ? null : (
              <TeamDraftHead
                draft={draft}
                isEmpty={isEmpty}
                isBehind={isBehind}
                canUndo={draft.before !== null && !isSending && !isUnsure}
                onUndo={undo}
              />
            )}
            <Tooltip content={label} shortcut="list.reply" isSuppressed={!isAtRest}>
              <div className="flex min-w-0">
                <Textarea
                  autoGrow
                  minRows={1}
                  maxRows={10}
                  aria-label={label}
                  aria-describedby={error === null ? undefined : errorId}
                  placeholder={label}
                  value={text}
                  readOnly={isSending}
                  className={cn(
                    'border-0 bg-transparent shadow-none focus-visible:shadow-none focus-visible:ring-0',
                    text === '' &&
                      'overflow-hidden whitespace-nowrap [mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)]',
                  )}
                  onChange={(event) => {
                    drafting.stop();
                    writeTeamReply({ ...place, text: event.target.value });
                  }}
                  onKeyDown={(event) => {
                    if (
                      eventMatches({
                        event: event.nativeEvent,
                        entry: SHORTCUTS['composer.submit'],
                      })
                    ) {
                      event.preventDefault();
                      void press({ key: 'send', task: send });
                    }
                  }}
                />
              </div>
            </Tooltip>
            {isAtRest ? null : (
              <div className="flex min-w-0 flex-col gap-tight px-tight pb-tight">
                <FieldError id={errorId} error={error} />
                <TeamWayLine workspaceId={workspaceId} offer={wayOffer} onAccept={writeLikeMe} />
                <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
                  <TeamReplyNote note={noteOf()} />
                  <TeamReplyVerbs
                    canDiscard={!isUntouched && !isSending}
                    canDraft={canDraft && !isDrafting && !isSending && !isUnsure}
                    hasDraft={draft !== null && !isEmpty}
                    isDrafting={isDrafting}
                    onDiscard={discard}
                    onStop={stop}
                    onDraft={write}
                  />
                  <TeamReplySend
                    label={hasFailed ? 'Send again' : `Send to ${spot.label}`}
                    fix={fix}
                    canSend={canSend}
                    canSendAgain={canSendAgain}
                    isBusy={isSending}
                    isCalm={isCalm}
                    onSend={() => void press({ key: 'send', task: send })}
                    onMend={onMend}
                    onOpen={openInSlack}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </ComposerSurface>
      {isAskShown ? (
        <TeamAskButton ref={askRef} thread={thread} isBeside={isAtRest} onAsk={onAsk} />
      ) : null}
    </div>
  );
};
