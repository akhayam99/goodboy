import { isRecord } from './helpers';

export type RunRouteShape = 'plan' | 'lead';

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
  changedTo?: RunRouteShape;
}>;

const textOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null);

const ROLE_ROUTE_READER = { removedIn: '0.54.0', choice: 'Lead' } as const;

type ParseParams = {
  readonly value: unknown;
};

export const parseRunRoute = ({ value }: ParseParams): RunRoute | null => {
  if (!isRecord(value)) {
    return null;
  }
  const shape = value.shape === 'plan' || value.shape === 'lead' ? value.shape : null;
  if (shape === null || typeof value.choice !== 'string' || typeof value.why !== 'string') {
    return null;
  }
  const row = typeof value.row === 'number' && Number.isInteger(value.row) ? value.row : 6;
  if (textOrNull(value.role) !== null) {
    return {
      shape: 'lead',
      row,
      presetName: null,
      closeness: null,
      choice: ROLE_ROUTE_READER.choice,
      why: value.why,
      ...(typeof value.ask === 'string' && { ask: value.ask }),
    };
  }
  return {
    shape,
    row,
    presetName: textOrNull(value.presetName),
    ...(typeof value.workflowId === 'string' && { workflowId: value.workflowId }),
    closeness: value.closeness === 'follow' || value.closeness === 'adapt' ? value.closeness : null,
    choice: value.choice,
    why: value.why,
    ...(typeof value.ask === 'string' && { ask: value.ask }),
    ...((value.changedTo === 'plan' || value.changedTo === 'lead') && {
      changedTo: value.changedTo,
    }),
  };
};
