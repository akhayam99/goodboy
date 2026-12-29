import { Reveal, SelectableRow, cn } from '@goodboy/ui';
import { AgentLivePhrase } from '../../../../auto/chat/AgentLivePhrase';
import { AgentRowHead } from '../../../../auto/chat/AgentRowHead';
import { DelegationClock } from '../../../../auto/chat/DelegationClock';
import { folderWaitTextOf } from '../../../../auto/chat/folderWaitTextOf';
import { shortPathsOf } from '../../../../auto/chat/shortPathsOf';
import { rowConditionOf } from '../../../work/rowConditionOf';
import { EMPTY_ARRAY } from '../../../../../store';
import type { WorkAgent } from '../../../work/workTypes';
import { AgentStory } from './AgentStory';
import { AnswerLine } from './AnswerLine';
import { RunAgentFiles } from './RunAgentFiles';
import { RunAgentLine } from './RunAgentLine';
import { RunAgentUnanswered } from './RunAgentUnanswered';
import { RunGraphAnswer } from './RunGraphAnswer';
import { RunGraphProviderMark } from './RunGraphProviderMark';
import { RunGraphRowMenu } from './RunGraphRowMenu';
import { RunRowMark } from './RunRowMark';
import { RunHelperLine } from './RunHelperLine';
import { agentLineOf } from './agentLineOf';
import { rowModelOf } from './rowModelOf';
import { rowWordOf } from './rowWordOf';
import type { RunPage } from './runPageTypes';

type Props = {
  readonly agent: WorkAgent;
  readonly page: RunPage;
  readonly helperPlace?: 'inner' | 'last' | null;
};

const ROW_CLASS =
  'relative isolate grid grid-cols-[24px_minmax(0,1fr)] gap-x-tight py-1 before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 before:rounded-md hover:bg-transparent hover:before:bg-hover';

export const RunAgent = ({ agent, page, helperPlace = null }: Props) => {
  const { row, repairedByKey, helpers } = agent;
  const { session, graph, storyKey } = page;
  const { agentId } = row;
  const condition = rowConditionOf({ row });
  const isWaiting = condition === 'waiting';
  const isOpen = storyKey === row.key;
  const storyId = `story-${row.key}`;
  const word = rowWordOf({ row });
  const model = rowModelOf({ provider: row.story.provider, model: row.story.model });
  const unanswered =
    agentId === null ? EMPTY_ARRAY : (page.unansweredByAgentId.get(agentId) ?? EMPTY_ARRAY);
  const isModelTold = row.story.model !== null && row.story.model !== page.usualModel;
  const delegation =
    row.delegationId === null ? null : (page.delegationById.get(row.delegationId) ?? null);
  const folderWait =
    delegation === null ? null : folderWaitTextOf({ delegation, view: page.view, graph });
  const stateText = folderWait ?? word.text;
  const line = agentLineOf({
    row,
    graph,
    delegation,
    question: agentId === null ? null : (page.questionByAgentId.get(agentId) ?? null),
    stoppedBy: agentId === null ? null : (page.agentById.get(agentId)?.stoppedBy ?? null),
    repairedByKey,
  });
  return (
    <li data-run-agent={row.key} className="relative flex min-w-0 flex-col">
      {helperPlace === null ? null : <RunHelperLine isLast={helperPlace === 'last'} />}
      <RunGraphRowMenu sessionId={session.id} agentId={agentId} rowKey={row.key}>
        {(menu) => (
          <SelectableRow
            selected={false}
            isExpanded={isOpen}
            ariaControls={storyId}
            ariaLabel={`${row.number} ${row.title}, ${stateText}`}
            onClick={() => page.folds.setStory({ storyKey: isOpen ? null : row.key })}
            dataAttributes={{ 'data-run-head': row.key }}
            {...(menu !== null && { menu })}
            className={cn(ROW_CLASS, page.hitKey === row.key && 'before:bg-selected')}
          >
            <span className="flex h-7 items-center">
              <RunRowMark row={row} size="compact" />
            </span>
            <span className="flex min-w-0 flex-col">
              <AgentRowHead
                name={row.noun}
                number={row.number}
                task={row.title === row.noun ? '' : shortPathsOf({ text: row.title })}
                isWaiting={isWaiting}
                isTaskFocusable={false}
                model={
                  <>
                    {isModelTold && !isWaiting && row.kind === 'agent' ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-meta text-faint-foreground @max-[480px]/agents:hidden">
                        <RunGraphProviderMark provider={model.providerId} />
                        {model.label}
                      </span>
                    ) : null}
                    <RunAgentFiles made={row.story.made} />
                  </>
                }
                time={
                  isWaiting ? (
                    stateText
                  ) : agentId === null ? null : (
                    <DelegationClock agentId={agentId} isLive={condition === 'running'} />
                  )
                }
              />
              {line === null ? null : (
                <RunAgentLine word={word}>
                  {condition === 'running' && delegation !== null ? (
                    <AgentLivePhrase sessionId={session.id} delegation={delegation} />
                  ) : line.parts.length === 0 ? null : (
                    <AnswerLine parts={line.parts} />
                  )}
                </RunAgentLine>
              )}
              <RunAgentUnanswered requests={unanswered} />
            </span>
          </SelectableRow>
        )}
      </RunGraphRowMenu>
      {agentId !== null && condition === 'needsYou' ? (
        <div className="flex min-w-0 pt-1 pb-tight pl-8 empty:hidden">
          <RunGraphAnswer
            sessionId={session.id}
            agentId={agentId}
            isFirst={page.firstAskerId === agentId}
          />
        </div>
      ) : null}
      <Reveal open={isOpen} id={storyId} className="min-w-0 pt-1 pb-tight pl-8">
        <AgentStory
          sessionId={session.id}
          row={row}
          graph={graph}
          events={page.events}
          artifacts={page.view.artifacts}
          unanswered={unanswered}
          onShowRow={page.onShowRow}
        />
      </Reveal>
      {helpers.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col pl-8">
          {helpers.map((helper, index) => (
            <RunAgent
              key={helper.row.key}
              agent={helper}
              page={page}
              helperPlace={index === helpers.length - 1 ? 'last' : 'inner'}
            />
          ))}
        </ul>
      )}
    </li>
  );
};
