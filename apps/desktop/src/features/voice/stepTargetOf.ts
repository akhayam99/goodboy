import type { AppStore } from '../../store/store';
import type { PlanStep } from '../commands/plan';
import { entriesOf } from '../commands/resolve/entriesOf';
import { objectKindOf } from '../commands/resolve/objectKindOf';
import { valueKeyOf } from '../commands/resolve/valueKeyOf';
import type { AnyVoiceCommand } from '../commands/voiceCommand';

type Params = {
  readonly step: PlanStep;
  readonly command: AnyVoiceCommand | undefined;
  readonly state: AppStore;
  readonly now: number;
};

const CHOICE_KINDS: ReadonlySet<string> = new Set(['place', 'setting', 'model']);

export const stepTargetOf = ({ step, command, state, now }: Params): string | null => {
  const resolved = step.resolved;
  if (resolved === null || command === undefined) {
    return null;
  }
  for (const [name, spec] of Object.entries(command.args)) {
    const kind = objectKindOf({ kind: spec.kind });
    const value = resolved[name];
    if (kind === null || CHOICE_KINDS.has(kind) || value === undefined) {
      continue;
    }
    const key = valueKeyOf({ value });
    const entry = entriesOf({ kind, state, now, choices: [], agentId: null }).find(
      (candidate) => valueKeyOf({ value: candidate.value }) === key,
    );
    if (entry !== undefined && entry.detail !== null && entry.detail !== '') {
      return entry.detail;
    }
  }
  return null;
};
