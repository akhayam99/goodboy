import type { RunRoute, RunRouteCloseness, Workflow } from '@goodboy/types';
import { RUN_ROUTE_COPY } from './runRouteCopy';

type PresetRouteParams = {
  readonly preset: Workflow;
  readonly closeness: RunRouteCloseness;
  readonly row: number;
  readonly why: string;
};

export const presetRouteOf = ({ preset, closeness, row, why }: PresetRouteParams): RunRoute => ({
  shape: 'lead',
  row,
  presetName: preset.name,
  workflowId: preset.id,
  closeness,
  choice: `${RUN_ROUTE_COPY.leadPlan({ name: preset.name })} · ${RUN_ROUTE_COPY.closeness[closeness]}`,
  why,
});

type ShapeRouteParams = {
  readonly row: number;
  readonly why: string;
};

export const leadRouteOf = ({ row, why }: ShapeRouteParams): RunRoute => ({
  shape: 'lead',
  row,
  presetName: null,
  closeness: null,
  choice: RUN_ROUTE_COPY.shapes.lead,
  why,
});
