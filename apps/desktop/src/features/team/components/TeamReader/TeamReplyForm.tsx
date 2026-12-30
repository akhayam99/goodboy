import { Button, FieldError, Textarea, useEscapeLayer } from '@goodboy/ui';
import { useEffect, useId, useRef } from 'react';
import { DockDraftBy } from '../../../../shared/dock/DockDraftBy';
import { eventMatches } from '../../../../shared/keyboard/dispatcher';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { isAttributionEnabled } from '../../../../shared/utils/attribution';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import type { SlackMendParams } from '../../../integrations/slack/slackRefusalTypes';
import { useOpenInSlack } from '../../hooks/useOpenInSlack';
import { useThreadDraft } from '../../hooks/useThreadDraft';
import type { TeamSpot } from '../../view/teamSpotOf';
import { hasNewerMessages } from '../../work/hasNewerMessages';
import { hasOpenChoice } from '../../work/hasOpenChoice';
import type { TeamThreadText } from '../../work/teamChatTypes';
import { TeamReplySend } from './TeamReplySend';

type Props = TeamThreadText & {
  readonly spot: TeamSpot;
  readonly canDraft: boolean;
  readonly keyLimit: string | null;
  readonly isHidden: boolean;
  readonly onMend: (params: SlackMendParams) => void;
  readonly onDrafted: () => void;
  readonly onClose: () => void;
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
  onMend,
  onDrafted,
  onClose,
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
  const drafting = useThreadDraft({ workspaceId, thread, messages, words, onDrafted });
  const takeTeamAsk = useAppStore((state) => state.takeTeamAsk);
  const isAsked = useAppStore((state) => state.teamAsks[workspaceId]?.key === key);
  const { press } = usePressed();
  const errorId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  useEscapeLayer(onClose, !isHidden);
  const wasHidden = useRef(isHidden);
  useEffect(() => {
    if (!isHidden && wasHidden.current) {
      boxRef.current?.querySelector('textarea')?.focus();
    }
    wasHidden.current = isHidden;
  }, [isHidden]);
  useEffect(() => {
    if (!isAsked || !canDraft || reply?.step === 'sending' || reply?.step === 'unsure') {
      return;
    }
    const ask = takeTeamAsk(place);
    if (ask === null) {
      return;
    }
    drafting.stop();
    drafting.write({ goal: ask.goal });
  });
  const text = reply?.text ?? '';
  const draft = reply?.draft ?? null;
  const isEmpty = text.trim() === '';
  const isDrafting = drafting.readerLabel !== null;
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
  const label = spot.isTalk ? `Reply to ${spot.label}` : `Reply in ${spot.label}`;

  const noteOf = (): string | null => {
    if (isDrafting) {
      return `${drafting.readerLabel} is reading the thread`;
    }
    if (isMendFirst && refusal === null) {
      return keyLimit;
    }
    if (isChoiceLeft) {
      return 'Fill in the brackets to send it';
    }
    return draft !== null && isSigning && !isEmpty ? 'Ends with "Written by Goodboy"' : null;
  };
  const focusField = (): void => boxRef.current?.querySelector('textarea')?.focus();
  const write = (): void => {
    focusField();
    drafting.write({ goal: null });
  };
  const stop = (): void => {
    focusField();
    drafting.stop();
  };
  const undo = (): void => {
    stop();
    undoTeamDraft(place);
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
    if (await sendTeamReply(place)) {
      onSent();
    }
  };
  const discard = (): void => {
    drafting.stop();
    writeTeamReply({ ...place, text: null });
    onClose();
  };

  return (
    <>
      {draft === null ? null : (
        <div className="flex min-w-0 items-center justify-between gap-tight">
          <div role="status" className="flex min-w-0 flex-col">
            {isEmpty ? null : <DockDraftBy readBy={draft.readBy} sources={draft.sources} />}
            {isBehind ? (
              <span className="text-meta text-warning">Newer messages came after this draft</span>
            ) : null}
          </div>
          {draft.before === null || isSending || isUnsure ? null : (
            <Button variant="ghost" size="sm" onClick={undo}>
              Undo
            </Button>
          )}
        </div>
      )}
      <div ref={boxRef} className="flex min-w-0 flex-col">
        <Textarea
          autoFocus
          autoGrow
          minRows={3}
          maxRows={10}
          aria-label={label}
          aria-describedby={error === null ? undefined : errorId}
          placeholder={label}
          value={text}
          readOnly={isSending}
          onChange={(event) => {
            drafting.stop();
            writeTeamReply({ ...place, text: event.target.value });
          }}
          onKeyDown={(event) => {
            if (eventMatches({ event: event.nativeEvent, entry: SHORTCUTS['composer.submit'] })) {
              event.preventDefault();
              void press({ key: 'send', task: send });
            }
          }}
        />
      </div>
      <FieldError id={errorId} error={error} />
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
        <span role="status" className="min-w-0 grow text-meta text-muted-foreground">
          {noteOf()}
        </span>
        <Button
          variant="ghost"
          size="sm"
          intent={actionIntentOf({ verb: 'discard' })}
          disabled={isSending}
          onClick={discard}
        >
          Discard
        </Button>
        {isDrafting ? (
          <Button
            variant="secondary"
            size="sm"
            intent={actionIntentOf({ verb: NAMES.stop })}
            onClick={stop}
          >
            {NAMES.stop}
          </Button>
        ) : null}
        {isDrafting || isSending || isUnsure || !canDraft ? null : (
          <Button variant="secondary" size="sm" onClick={write}>
            Draft it
          </Button>
        )}
        <TeamReplySend
          label={hasFailed ? 'Send again' : `Send to ${spot.label}`}
          fix={fix}
          canSend={canSend}
          canSendAgain={canSendAgain}
          isBusy={isSending}
          onSend={() => void press({ key: 'send', task: send })}
          onMend={onMend}
          onOpen={openInSlack}
        />
      </div>
    </>
  );
};
