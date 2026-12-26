import { useMemo } from 'react';
import { PAGE_TITLE_CLASS, Tooltip, TruncatedText, cn } from '@goodboy/ui';
import type { Agent, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useInlineRename } from '../../../../shared/hooks/useInlineRename';
import { useRenameRequest } from '../../../../shared/hooks/useRenameRequest';
import { isAutoResolverName } from '../../../../shared/utils/agentDisplayName';
import { agentObjectKey } from '../../../actions/agentObjectKey';
import { agentTaskLabelOf } from '../../../auto/agentTaskLabelOf';
import { autoTreeOfAgent } from '../../../auto/autoTreeOfAgent';
import { agentLabelOf } from '../../../auto/graph/agentLabelOf';
import { useFixRunName } from '../../../resolve/hooks/useFixRunName';
import { classifyAgent } from '../../agent-kind';
import { autoRunTitleOf } from '../../autoRunTitleOf';
import { agentPageTitleOf } from '../../agentPageTitleOf';

type Props = {
  readonly agent: Agent;
  readonly sessionId: SessionId;
  readonly brief?: string | null;
};

export const AgentTitle = ({ agent, sessionId, brief = null }: Props) => {
  const agentId = agent.id;
  const renameAgent = useAppStore((state) => state.renameAgent);
  const kindOverride = useAppStore((state) => state.agentKindOverride[agentId] ?? null);
  const fixRunName = useFixRunName({ sessionId, agentId });
  const views = useAppStore((state) => state.autoTreeViews[sessionId]);
  const task = useMemo(() => agentTaskLabelOf({ views, agentId }), [views, agentId]);
  const runTitle = useAppStore((state) => autoRunTitleOf({ state, sessionId, agentId }));
  const label = useAppStore((state) => {
    const tree = autoTreeOfAgent({ views: state.autoTreeViews[sessionId] ?? [], agentId });
    const agents = state.sessionPhaseRuns[sessionId];
    return tree?.kind !== 'child' || agents === undefined
      ? null
      : agentLabelOf({ view: tree.view, agents, agentId });
  });
  const rename = useInlineRename({
    value: agent.name,
    onCommit: (next) => renameAgent(sessionId, agentId, next),
  });
  useRenameRequest({
    objectKey: agentObjectKey({ agentId }),
    anchorKeys: [`agent-header:${agentId}`],
    onRename: rename.start,
  });

  if (rename.editing) {
    return (
      <Tooltip content={rename.error ?? undefined}>
        <input
          autoFocus
          value={rename.draft}
          aria-label="Rename agent"
          onChange={(event) => rename.setDraft(event.target.value)}
          onKeyDown={rename.onKeyDown}
          onBlur={rename.onBlur}
          aria-invalid={rename.error !== null}
          className={cn(
            PAGE_TITLE_CLASS,
            'w-full min-w-0 rounded-md bg-background px-2 py-0.5 text-foreground outline-none ring-1',
            rename.error !== null ? 'ring-danger' : 'ring-primary',
          )}
        />
      </Tooltip>
    );
  }

  const kind = classifyAgent({ agent, override: kindOverride });
  const isUnnamedFixRun = kind === 'resolver' && isAutoResolverName({ name: agent.name });
  const title =
    runTitle ??
    (isUnnamedFixRun ? fixRunName : null) ??
    agentPageTitleOf({ name: agent.name, kind, label, task, brief });
  return (
    <TruncatedText className="min-w-0" onDoubleClick={rename.start}>
      {title}
    </TruncatedText>
  );
};
