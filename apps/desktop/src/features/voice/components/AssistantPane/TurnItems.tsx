import type { VoicePorts } from '../../../commands/voicePorts';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';
import { useAppStore } from '../../../../store';
import { askHandoffOf } from '../../askHandoffOf';
import { openChoiceOf } from '../../openChoiceOf';
import { openChoiceTurnIdOf } from '../../openChoiceTurnIdOf';
import { planHereOf } from '../../planHereOf';
import { turnItemGroupsOf } from '../../turnItemGroupsOf';
import { turnItemsOf } from '../../turnItemsOf';
import { ActionList } from './ActionList';
import { AskHandoffRow } from './AskHandoffRow';
import { AssistantAnswer } from './AssistantAnswer';
import { ChoiceItem } from './ChoiceItem';
import { EndLine } from './EndLine';
import { WorkGroup } from './WorkGroup';

type Props = {
  readonly turn: VoiceTurnEntry;
  readonly ports: VoicePorts;
};

export const TurnItems = ({ turn, ports }: Props) => {
  const items = turnItemsOf({ turn });
  const groups = turnItemGroupsOf({ items });
  const isChoicePinned = useAppStore(
    (state) =>
      openChoiceTurnIdOf({ state }) === turn.id && planHereOf({ state })?.status !== 'needs',
  );
  const pinnedChoice = isChoicePinned ? (openChoiceOf({ items })?.choice ?? null) : null;
  const handoff = askHandoffOf({ turn });
  const hasGivenUp = useAppStore(
    (state) => state.voiceLoop?.id === turn.id && state.voiceLoop.status === 'failed',
  );
  const isStopped =
    hasGivenUp ||
    turn.status === 'failed' ||
    turn.status === 'cancelled' ||
    turn.status === 'stopped';
  return (
    <>
      {groups.map((group, index) => {
        if (group.kind === 'reads') {
          return (
            <WorkGroup key={index} reads={group.reads} isWorking={turn.status === 'running'} />
          );
        }
        if (group.kind === 'actions') {
          return (
            <ActionList
              key={index}
              turnId={turn.id}
              stepIndexes={group.stepIndexes}
              ports={ports}
            />
          );
        }
        const { item } = group;
        if (item.kind === 'choice') {
          return item === pinnedChoice ? null : <ChoiceItem key={index} choice={item} />;
        }
        if (item.kind === 'answer') {
          return <AssistantAnswer key={index} answer={item} />;
        }
        if (item.kind === 'end') {
          return (
            <EndLine
              key={index}
              turnId={turn.id}
              text={item.text}
              isStopped={isStopped}
              ports={ports}
            />
          );
        }
        return null;
      })}
      {handoff === null ? null : <AskHandoffRow handoff={handoff} />}
    </>
  );
};
