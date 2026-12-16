import type { AgentTurnSpanEndReason, EffortLevel, ProviderId } from '@goodboy/types';

export type RanModel = {
  readonly key: string;
  readonly provider: ProviderId | null;
  readonly name: string;
  readonly effort: string | null;
  readonly effortLevel?: EffortLevel | null;
  readonly effortLevels?: ReadonlyArray<EffortLevel>;
  readonly endReason: AgentTurnSpanEndReason | null;
  readonly endedAtMs: number | null;
};

export type ModelsSummary = {
  readonly name: string;
  readonly detail: string | null;
  readonly providers: ReadonlyArray<ProviderId>;
};

type SummaryModel = Pick<RanModel, 'key' | 'provider' | 'name'> & {
  readonly effort?: string | null;
  readonly stepCount?: number;
};

type SummaryParams = {
  readonly models: ReadonlyArray<SummaryModel>;
  readonly isRun?: boolean;
};

type OtherModelsParams = {
  readonly count: number;
};

const otherModelsLabel = ({ count }: OtherModelsParams): string =>
  count === 1 ? '+ 1 model' : `+ ${count} models`;

export const modelsSummary = ({ models, isRun = false }: SummaryParams): ModelsSummary | null => {
  const distinct = new Map<string, SummaryModel>();
  for (const model of models) {
    if (!distinct.has(model.key)) {
      distinct.set(model.key, model);
    }
  }
  const list = Array.from(distinct.values());
  const first = list[0];
  if (first === undefined) {
    return null;
  }
  const providers: Array<ProviderId> = [];
  for (const model of list) {
    if (model.provider !== null && !providers.includes(model.provider)) {
      providers.push(model.provider);
    }
  }
  if (list.length === 1) {
    return { name: first.name, detail: isRun ? null : (first.effort ?? null), providers };
  }
  if (isRun) {
    const top = list.reduce((best, model) =>
      (model.stepCount ?? 0) > (best.stepCount ?? 0) ? model : best,
    );
    return { name: top.name, detail: otherModelsLabel({ count: list.length - 1 }), providers };
  }
  if (list.length === 2) {
    const last = list[1] ?? first;
    return { name: last.name, detail: `from ${first.name}`, providers };
  }
  return { name: `${list.length} models`, detail: null, providers };
};
