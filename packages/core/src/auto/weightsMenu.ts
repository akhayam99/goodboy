import { type ProviderId } from '@goodboy/types';
import { WEIGHT_CLASSES, type WeightClass } from '@goodboy/types/weights';
import { buildCandidates } from '../providers/candidates/buildCandidates';
import { candidateCauseTextOf } from '../providers/candidates/candidateCauses';
import type { Candidate, CandidateInputs } from '../providers/candidates/types';
import { catalogModelForId } from '../providers/catalogModelForId';
import { modelEffortLevels } from '../providers/clampEffortForModel';
import { defaultEffortForWeight } from '../providers/weights/defaultEffortForWeight';

const MENU_ROLE = 'scout';

const MENU_WEIGHTS: ReadonlyArray<WeightClass> = [...WEIGHT_CLASSES].reverse();

const PROVIDER_NAME: Readonly<Partial<Record<ProviderId, string>>> = {
  anthropic: 'Claude',
  codex: 'Codex',
  cursor: 'Cursor',
  gemini: 'Gemini',
  copilot: 'Copilot',
};

const SHOWN_CAUSES: ReadonlyArray<string> = [
  'at-limit',
  'cooldown',
  'signed-out',
  'breaker',
  'budget',
];

type NameParams = {
  readonly provider: ProviderId;
};

const providerNameOf = ({ provider }: NameParams): string => PROVIDER_NAME[provider] ?? provider;

type EntryParams = {
  readonly row: Candidate;
};

const weightEntryOf = ({ row }: EntryParams): string => {
  const label =
    catalogModelForId({ provider: row.provider, modelId: row.model })?.label ?? row.model;
  const levels = modelEffortLevels({ model: row.model, provider: row.provider });
  const efforts = levels === null ? 'no effort setting' : `efforts ${levels.join(', ')}`;
  const used = row.room === null ? [] : [`${Math.round(row.room.usedPercent)}% used`];
  return `${label} on ${providerNameOf({ provider: row.provider })} (${[efforts, ...used].join('; ')})`;
};

type LineParams = {
  readonly inputs: CandidateInputs;
  readonly weight: WeightClass;
};

const weightLineOf = ({ inputs, weight }: LineParams): string => {
  const list = buildCandidates({
    inputs,
    need: { role: MENU_ROLE, size: null, scope: 'helper', weight, effort: null },
  });
  const runnable = list.rows.filter((row) => row.cause === null);
  const blocked = list.rows.flatMap((row) =>
    row.cause !== null && SHOWN_CAUSES.includes(row.cause)
      ? [
          `${providerNameOf({ provider: row.provider })} is ${candidateCauseTextOf({ cause: row.cause })}.`,
        ]
      : [],
  );
  const first = runnable[0];
  if (first === undefined) {
    return [`${weight}: no model can run now.`, ...blocked].join(' ');
  }
  const fallback = defaultEffortForWeight({ weight, provider: first.provider });
  return [
    `${weight} (default effort ${fallback}): ${runnable.map((row) => weightEntryOf({ row })).join('; ')}.`,
    ...blocked,
  ].join(' ');
};

type Params = {
  readonly inputs: CandidateInputs;
};

export const weightsMenuOf = ({ inputs }: Params): string =>
  [
    'WEIGHTS RIGHT NOW. Ask for a weight; the app picks a model of that weight and uses the effort you ask for among the efforts that model offers, or the default of the weight. A reviewer and a planner are standard with effort high; a large diff is heavy. A simple local write is light or standard with effort low; a diagnosis or a lookup uses the default effort.',
    ...MENU_WEIGHTS.map((weight) => weightLineOf({ inputs, weight })),
  ].join('\n');
