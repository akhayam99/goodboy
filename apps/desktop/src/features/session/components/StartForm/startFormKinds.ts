import type { WorkflowId } from '@goodboy/types';
import type { StartKind, StartShape } from '../../../../store/slices/sessionDraft/state';

export type StartFormKind = 'lead' | 'preset' | 'agent';

export type StartSettingKey = 'where' | 'level' | 'limit' | 'guidance';

const START_KIND_SETTINGS = {
  lead: ['where', 'level', 'limit', 'guidance'],
  preset: ['where', 'level', 'limit', 'guidance'],
  agent: ['where', 'level', 'guidance'],
} as const satisfies Record<StartFormKind, ReadonlyArray<StartSettingKey>>;

const START_PICK_SETTINGS = [
  'where',
  'level',
  'limit',
  'guidance',
] as const satisfies ReadonlyArray<StartSettingKey>;

type UsedParams = {
  readonly kind: StartFormKind | null;
};

export const startSettingsUsedBy = ({ kind }: UsedParams): ReadonlyArray<StartSettingKey> =>
  kind === null ? START_PICK_SETTINGS : START_KIND_SETTINGS[kind];

type KindParams = {
  readonly kind: StartFormKind;
};

export const startShapeOfFormKind = ({ kind }: KindParams): StartShape =>
  kind === 'lead' ? 'autoAgent' : kind;

type DraftParams = {
  readonly startKind: StartKind | null;
  readonly startShape: StartShape | null;
  readonly workflowId: WorkflowId | null;
};

export const startFormKindOfDraft = ({
  startKind,
  startShape,
  workflowId,
}: DraftParams): StartFormKind | null => {
  if (startKind !== 'workflow' && startKind !== 'agent') {
    return null;
  }
  if (startShape === 'preset') {
    return workflowId === null ? null : 'preset';
  }
  return startShape === 'agent' ? 'agent' : null;
};
