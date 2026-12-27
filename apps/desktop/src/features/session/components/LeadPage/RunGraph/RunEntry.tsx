import { ASSISTANT_NAME } from '@goodboy/core/voice';
import { Button, ClampedProse } from '@goodboy/ui';
import { formatClock } from '../../../../../shared/utils/time/formatClock';
import { formatDayMonth } from '../../../../../shared/utils/time/formatDayMonth';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { WorkEntry } from '../../../work/workTypes';
import { WorkEntryRow } from '../../WorkEntryRow';
import { WorkEntryMark } from '../../WorkEntryRow/WorkEntryMark';
import { WorkEntryResults } from '../../WorkEntryRow/WorkEntryResults';
import { AnswerLine } from './AnswerLine';
import { RunAgents } from './RunAgents';
import { RunAgentsTail } from './RunAgentsTail';
import { RunStep } from './RunStep';
import { entryFallbackOf } from './entryFallbackOf';
import { entryLabelOf } from './entryLabelOf';
import { runFoldKeys } from './runFoldKeys';
import type { RunPage } from './runPageTypes';

type Props = {
  readonly entry: WorkEntry;
  readonly isLast: boolean;
  readonly isNewDay: boolean;
  readonly page: RunPage;
};

export const RunEntry = ({ entry, isLast, isNewDay, page }: Props) => {
  const { index, atMs, answer, results, steps, agents, rows } = entry;
  const foldKey = runFoldKeys.entry({ index });
  const isOpen = page.folds.isOpenOf({ key: foldKey });
  const onToggle = () => page.folds.setFold({ key: foldKey, isOpen: !isOpen });
  const title = entry.request ?? page.session.goal;
  const fallback =
    answer === null
      ? entryFallbackOf({ entry, leadPhrase: page.leadPhrase, lead: page.lead })
      : null;
  const hasResults =
    results.requests.length > 0 ||
    results.reports.length > 0 ||
    results.files !== null ||
    results.isPushed;
  const clock = formatClock({ at: atMs });
  const time = isNewDay ? `${formatDayMonth({ at: atMs })}, ${clock}` : clock;
  return (
    <WorkEntryRow
      id={foldKey}
      label={entryLabelOf({ entry, title })}
      mark={<WorkEntryMark entry={entry} />}
      title={title}
      line={answer === null ? fallback : <AnswerLine parts={answer.parts} />}
      full={
        answer === null ? (
          fallback === null ? null : (
            <p className="text-body text-muted-foreground">{fallback}</p>
          )
        ) : (
          <ClampedProse text={answer.written} lines={8} className="text-muted-foreground" />
        )
      }
      time={entry.isByAssistant ? `${ASSISTANT_NAME} wrote · ${time}` : time}
      note={entry.addedText === null ? null : `Added by ${ASSISTANT_NAME}: ${entry.addedText}`}
      results={
        hasResults ? <WorkEntryResults sessionId={page.session.id} results={results} /> : null
      }
      tail={
        rows.length === 0 ? null : (
          <RunAgentsTail entry={entry} isOpen={isOpen} onToggle={onToggle} />
        )
      }
      isOpen={isOpen}
      isLast={isLast}
      onToggle={onToggle}
    >
      {steps.length === 0 ? null : (
        <div className="flex min-w-0 flex-col gap-tight">
          {steps.map((step) => (
            <RunStep
              key={step.key}
              entryIndex={index}
              step={step}
              isLive={entry.isLive}
              page={page}
            />
          ))}
        </div>
      )}
      {agents.length === 0 ? null : <RunAgents groupKey={foldKey} agents={agents} page={page} />}
      <div className="flex">
        <Button
          variant={entry.isLeadAsking ? 'primary' : 'ghost'}
          size={entry.isLeadAsking ? 'sm' : 'xs'}
          isFlush={!entry.isLeadAsking}
          {...(!entry.isLeadAsking && { intent: actionIntentOf({ verb: 'open' }) })}
          onClick={page.onShowChat}
        >
          {entry.isLeadAsking ? 'Answer in the chat' : 'Read it in the chat'}
        </Button>
      </div>
    </WorkEntryRow>
  );
};
