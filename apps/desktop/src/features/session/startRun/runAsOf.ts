import type { RunRouteCloseness } from '@goodboy/types';
import { leadRouteOf, presetRouteOf } from './routeChoiceOf';
import { RUN_ROUTE_COPY } from './runRouteCopy';
import { runRouteOf, type RunRouteFacts, type RunRouteResult } from './runRouteOf';

export type RunAs =
  | Readonly<{ kind: 'auto' }>
  | Readonly<{ kind: 'autoAgent' }>
  | Readonly<{ kind: 'preset'; presetId: string; closeness?: RunRouteCloseness }>;

export const AUTO_RUN_AS: RunAs = { kind: 'auto' };

type Params = {
  readonly runAs: RunAs;
  readonly facts: RunRouteFacts;
};

export const runAsRouteOf = ({ runAs, facts }: Params): RunRouteResult => {
  const typed = runRouteOf({ facts });
  if (runAs.kind === 'auto' || typed.route.why === RUN_ROUTE_COPY.why.picked) {
    return typed;
  }
  const ask = facts.text.trim();
  const why = RUN_ROUTE_COPY.why.picked;
  if (runAs.kind === 'autoAgent') {
    return {
      route: leadRouteOf({ row: 1, why }),
      ask,
      preset: null,
    };
  }
  const preset = facts.presets.find((entry) => entry.id === runAs.presetId);
  if (preset === undefined) {
    return typed;
  }
  return {
    route: presetRouteOf({ preset, closeness: runAs.closeness ?? 'follow', row: 1, why }),
    ask,
    preset,
  };
};
