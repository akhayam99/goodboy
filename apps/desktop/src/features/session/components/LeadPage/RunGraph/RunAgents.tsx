import type { WorkAgent } from '../../../work/workTypes';
import { RunAgent } from './RunAgent';
import { RunFoldButton } from './RunFoldButton';
import { foldedAgentsOf } from './foldedAgentsOf';
import { hasAgentRow } from './hasAgentRow';
import { runFoldKeys } from './runFoldKeys';
import type { RunPage } from './runPageTypes';

type Props = {
  readonly groupKey: string;
  readonly agents: ReadonlyArray<WorkAgent>;
  readonly page: RunPage;
};

export const RunAgents = ({ groupKey, agents, page }: Props) => {
  const { shown, folded } = foldedAgentsOf({ agents, settledKeys: page.settledKeys });
  const foldKey = runFoldKeys.done({ groupKey });
  const isOpen =
    page.folds.chosenOf({ key: foldKey }) ?? hasAgentRow({ agents: folded, rowKey: page.storyKey });
  const listId = `agents-${foldKey}`;
  const foldedCount = folded.reduce((total, { helpers }) => total + 1 + helpers.length, 0);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ul className="flex min-w-0 flex-col">
        {shown.map((agent) => (
          <RunAgent key={agent.row.key} agent={agent} page={page} />
        ))}
      </ul>
      {folded.length === 0 ? null : (
        <>
          <div className="flex">
            <RunFoldButton
              isOpen={isOpen}
              controls={listId}
              onToggle={() => page.folds.setFold({ key: foldKey, isOpen: !isOpen })}
            >
              <span className="tabular-nums">{`${foldedCount} done`}</span>
            </RunFoldButton>
          </div>
          {isOpen ? (
            <ul id={listId} className="flex min-w-0 flex-col">
              {folded.map((agent) => (
                <RunAgent key={agent.row.key} agent={agent} page={page} />
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
};
