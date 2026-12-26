import { modeSupportFor } from '@goodboy/core/permissions';
import type { ClaudePermissionMode, ProviderId } from '@goodboy/types';
import { joinWords } from '../utils/joinWords';
import { modeCopyOf } from './modeCopy';

const NAMES_SHOWN = 3;

type Agent = Readonly<{
  id: ProviderId;
  label: string;
}>;

type Params = {
  readonly mode: ClaudePermissionMode;
  readonly agents: ReadonlyArray<Agent>;
};

export const runsAsLineOf = ({ mode, agents }: Params): string | null => {
  const changed = agents.filter(
    (agent) => modeSupportFor({ provider: agent.id, mode }).support === 'fallback',
  );
  const [first] = changed;
  if (first === undefined) {
    return null;
  }
  const names =
    changed.length > NAMES_SHOWN
      ? `${changed.length} of your agents`
      : joinWords({ words: changed.map((agent) => agent.label) });
  const { runsAs } = modeSupportFor({ provider: first.id, mode });
  return `On ${names} it runs as ${modeCopyOf({ mode: runsAs }).label}.`;
};
