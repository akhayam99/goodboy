import type { AgentTaskLabel } from '../../../auto/agentTaskLabelOf';
import { agentDisplayName } from '../../../../shared/utils/agentDisplayName';
import { firstLineOf } from '../../../../shared/utils/firstLineOf';
import { AGENT_KIND_META, type AgentKind } from '../../agent-kind';
import { isDefaultAgentName } from '../../isDefaultAgentName';

type Params = {
  readonly name: string;
  readonly kind: AgentKind;
  readonly label: string | null;
  readonly task: AgentTaskLabel | null;
  readonly brief: string | null;
};

export const agentPageTitleOf = ({ name, kind, label, task, brief }: Params): string => {
  const shownName = agentDisplayName({ name, kind });
  const isUnnamed =
    isDefaultAgentName({ name, kind }) ||
    (task !== null && isDefaultAgentName({ name, kind: task.kind }));
  if (!isUnnamed) {
    return label === null ? shownName : `${label} · ${shownName}`;
  }
  const ask = task?.title ?? (brief === null ? null : firstLineOf({ text: brief }));
  if (ask === null) {
    return label ?? shownName;
  }
  if (kind === 'auto') {
    return ask;
  }
  return `${label ?? task?.role ?? AGENT_KIND_META[kind].noun} · ${ask}`;
};
