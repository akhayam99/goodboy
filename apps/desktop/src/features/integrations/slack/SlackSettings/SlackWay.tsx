import { FieldError } from '@goodboy/ui';
import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { useEffect, useId, useRef, useState } from 'react';
import { DraftField } from '../../../../shared/components/DraftField';
import { MAX_TEAM_WAY } from '../../../team/way/MAX_TEAM_WAY';
import { MIN_OWN_MESSAGES } from '../../../team/way/MIN_OWN_MESSAGES';
import { NO_WAY_READER } from '../../../team/way/NO_WAY_READER';
import { teamWayOf } from '../../../team/way/teamWayOf';
import { teamWayValueOf } from '../../../team/way/teamWayValueOf';
import { tooFewLineOf } from '../../../team/way/tooFewLineOf';
import { wayOfferLineOf } from '../../../team/way/wayOfferLineOf';
import { SlackWayVerbs } from './SlackWayVerbs';
import { useTeamWay } from './useTeamWay';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
};

export const SlackWay = ({ workspaceId, slack }: Props) => {
  const way = useTeamWay({ workspaceId, slack });
  const { text, count, readerLabel, isReading, learningBy, error } = way;
  const errorId = useId();
  const [edit, setEdit] = useState<string | null>(null);
  const sent = useRef<string | null>(null);

  useEffect(() => {
    sent.current = null;
    setEdit(null);
  }, [text]);
  useEffect(() => {
    if (error !== null) {
      sent.current = null;
    }
  }, [error]);

  const leave = (): void => {
    if (text === null || edit === null || edit === sent.current) {
      return;
    }
    const clean = teamWayOf({ raw: teamWayValueOf({ text: edit }) })?.text ?? '';
    if (clean === text) {
      setEdit(null);
      return;
    }
    sent.current = clean;
    setEdit(clean);
    way.save({ text: clean });
  };
  const leaveNow = useRef(leave);
  leaveNow.current = leave;
  useEffect(() => () => leaveNow.current(), []);

  const isKnown = text !== null && text !== '';
  const hasEnough = count >= MIN_OWN_MESSAGES;

  const lineOf = (): string => {
    if (learningBy !== null) {
      return `${learningBy} is reading your messages`;
    }
    if (isKnown) {
      return 'Kept on this computer. It goes with each draft.';
    }
    if (hasEnough) {
      return readerLabel === null ? NO_WAY_READER : wayOfferLineOf({ label: readerLabel, count });
    }
    return isReading ? 'Your channels are still being read.' : tooFewLineOf({ count });
  };

  if (text === null) {
    return <FieldError id={errorId} error={error} />;
  }
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {isKnown ? (
        <DraftField
          label="How you write"
          minRows={3}
          maxRows={16}
          value={edit ?? text}
          isDisabled={learningBy !== null}
          error={error}
          onChange={(change) => setEdit(change.text.slice(0, MAX_TEAM_WAY))}
          onLeave={leave}
        />
      ) : (
        <FieldError id={errorId} error={error} />
      )}
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <span role="status" className="min-w-0 flex-1 basis-64 text-meta text-muted-foreground">
          {lineOf()}
        </span>
        <SlackWayVerbs
          isKnown={isKnown}
          isLearning={learningBy !== null}
          canLearn={hasEnough && readerLabel !== null}
          onLearn={way.learn}
          onStop={way.stop}
          onDelete={way.forget}
        />
      </div>
    </div>
  );
};
