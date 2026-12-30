import type { VoicePorts } from '../../../commands/voicePorts';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';
import { useAppStore } from '../../../../store';
import { answerHeadlineOf } from '../../answerHeadlineOf';
import { askHandoffOf } from '../../askHandoffOf';
import { foldedLineOf } from '../../foldedLineOf';
import { isEndOfSteps } from '../../isEndOfSteps';
import { readLinesOf } from '../../loop/readLinesOf';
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
import { FoldedActs } from './FoldedActs';
import { ReadLine } from './ReadLine';
import { ReportOffer } from './ReportOffer';
import { AgentWorking } from '../AgentWorking';
import { TurnConsent } from '../TurnConsent';

type Props = {
  readonly turn: VoiceTurnEntry;
  readonly ports: VoicePorts;
};

export const TurnItems = ({ turn, ports }: Props) => {
  const items = turnItemsOf({ turn });
  const groups = turnItemGroupsOf({ items });
  const isChoiceOpen = useAppStore(
    (state) =>
      openChoiceTurnIdOf({ state }) === turn.id && planHereOf({ state })?.status !== 'needs',
  );
  const openChoice = isChoiceOpen ? (openChoiceOf({ items })?.choice ?? null) : null;
  const handoff = askHandoffOf({ turn });
  const hasGivenUp = useAppStore(
    (state) => state.voiceLoop?.id === turn.id && state.voiceLoop.status === 'failed',
  );
  const isStopped =
    hasGivenUp ||
    turn.status === 'failed' ||
    turn.status === 'cancelled' ||
    turn.status === 'stopped';
  const reads = items.filter((item) => item.kind === 'read');
  const lastRead = reads[reads.length - 1];
  const hasAnswer = items.some((item) => item.kind === 'answer');
  const folded = foldedLineOf({ turn });
  const headline = hasAnswer ? null : answerHeadlineOf({ turn });
  const hasActionOrQuestion = items.some(
    (item) => item.kind === 'action' || item.kind === 'choice',
  );
  const isAsking = useAppStore((state) => {
    const plan = planHereOf({ state });
    return plan?.id === turn.id && plan.status === 'needs';
  });
  const isWorking =
    turn.status === 'running' && !isStopped && !hasAnswer && !hasActionOrQuestion && !isAsking;
  return (
    <>
      {groups.map((group, index) => {
        if (group.kind === 'reads') {
          const lines = readLinesOf({ reads: group.reads });
          return lines.length === 0 ? null : (
            <div key={index} className="flex min-w-0 flex-col">
              {lines.map((line, at) => (
                <ReadLine key={at} line={line} />
              ))}
            </div>
          );
        }
        if (group.kind === 'actions') {
          if (headline !== null && turn.steps.length === 1) {
            return null;
          }
          return folded === null ? (
            <ActionList
              key={index}
              turnId={turn.id}
              stepIndexes={group.stepIndexes}
              ports={ports}
            />
          ) : (
            <FoldedActs
              key={index}
              turn={turn}
              line={folded}
              stepIndexes={group.stepIndexes}
              ports={ports}
            />
          );
        }
        const { item } = group;
        if (item.kind === 'choice') {
          return (
            <ChoiceItem
              key={index}
              choice={item}
              turnId={turn.id}
              isOpen={item === openChoice}
              ports={ports}
            />
          );
        }
        if (item.kind === 'answer') {
          return <AssistantAnswer key={index} answer={item} />;
        }
        if (item.kind === 'consent') {
          return <TurnConsent key={index} item={item} turnId={turn.id} ports={ports} />;
        }
        if (item.kind === 'reportOffer') {
          return <ReportOffer key={index} meetingId={item.meetingId} />;
        }
        if (item.kind === 'standIn') {
          return (
            <p key={index} data-assistant-stand-in="" className="text-meta text-faint-foreground">
              {item.text}
            </p>
          );
        }
        if (item.kind === 'end') {
          return isEndOfSteps({ turn, text: item.text }) ? null : (
            <EndLine
              key={index}
              turnId={turn.id}
              text={item.text}
              isStopped={isStopped || item.isStopped === true}
              ports={ports}
            />
          );
        }
        return null;
      })}
      {headline === null ? null : (
        <AssistantAnswer answer={{ kind: 'answer', markdown: headline, refs: [], asOf: null }} />
      )}
      {isWorking ? (
        <AgentWorking label={lastRead?.kind === 'read' ? lastRead.label : null} />
      ) : null}
      {handoff === null ? null : <AskHandoffRow handoff={handoff} />}
    </>
  );
};
