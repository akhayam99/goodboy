import { isRecord } from './helpers';

export type RunRouteShape = 'lead';

export type RunRouteCloseness = 'follow' | 'adapt';

export type RunRoute = Readonly<{
  shape: RunRouteShape;
  row: number;
  presetName: string | null;
  workflowId?: string;
  closeness: RunRouteCloseness | null;
  choice: string;
  why: string;
  ask?: string;
}>;

const textOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null);

const LEAD_CHOICE = 'Lead';

const SAVED_SHAPES: ReadonlySet<unknown> = new Set(['lead', 'plan', 'orchestrated']);

type ParseParams = {
  readonly value: unknown;
};

export const parseRunRoute = ({ value }: ParseParams): RunRoute | null => {
  if (!isRecord(value)) {
    return null;
  }
  if (
    !SAVED_SHAPES.has(value.shape) ||
    typeof value.choice !== 'string' ||
    typeof value.why !== 'string'
  ) {
    return null;
  }
  const row = typeof value.row === 'number' && Number.isInteger(value.row) ? value.row : 6;
  if (value.shape !== 'lead' || textOrNull(value.role) !== null) {
    return {
      shape: 'lead',
      row,
      presetName: null,
      closeness: null,
      choice: LEAD_CHOICE,
      why: value.why,
      ...(typeof value.ask === 'string' && { ask: value.ask }),
    };
  }
  return {
    shape: 'lead',
    row,
    presetName: textOrNull(value.presetName),
    ...(typeof value.workflowId === 'string' && { workflowId: value.workflowId }),
    closeness: value.closeness === 'follow' || value.closeness === 'adapt' ? value.closeness : null,
    choice: value.choice,
    why: value.why,
    ...(typeof value.ask === 'string' && { ask: value.ask }),
  };
};
