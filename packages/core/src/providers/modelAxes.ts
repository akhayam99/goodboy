import type {
  AnthropicModel,
  CatalogModel,
  CursorModel,
  EffortAxis,
  EffortLevel,
  ModelAxes,
  ModelAxisOption,
  ModelSelection,
  ToggleAxis,
  VariantAxis,
} from '@goodboy/types';
import { MODEL_CATALOGS } from './catalogs';
import { ANTHROPIC_CATALOG } from './claude/catalog';
import { resolveCursorCombo } from './cursorCombo';
import { customServiceOf } from './custom/customServiceOf';
import { EFFORT_ORDER } from './effortOrder';

const CURSOR_EFFORT_ORDER = [
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
] satisfies ReadonlyArray<EffortLevel>;

const ANTHROPIC_MODELS: ReadonlyArray<AnthropicModel> = ANTHROPIC_CATALOG;

const ANTHROPIC_EFFORT_ORDER: ReadonlyArray<EffortLevel> = EFFORT_ORDER.filter((level) =>
  ANTHROPIC_MODELS.some((candidate) => candidate.efforts.includes(level)),
);

type Params = {
  readonly model: CatalogModel;
  readonly selection: ModelSelection;
  readonly catalog?: ReadonlyArray<CatalogModel>;
};

type EffortParams = {
  readonly label: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
};

type SelectionAxesParams = {
  readonly model: CatalogModel;
  readonly catalog?: ReadonlyArray<CatalogModel>;
};

type CursorParams = {
  readonly model: CursorModel;
  readonly selection: ModelSelection;
  readonly catalog?: ReadonlyArray<CatalogModel>;
};

type CursorToggleParams = CursorParams & {
  readonly thinking: boolean;
  readonly fast: boolean;
};

const effortAxis = ({ label, efforts }: EffortParams): EffortAxis | null => {
  if (efforts.length === 0) {
    return null;
  }
  return {
    label,
    levels: efforts.map((level) => ({ level, available: true })),
  };
};

const inShownOrder = ({
  model,
  catalog: shown,
}: SelectionAxesParams): ReadonlyArray<CatalogModel> => {
  const catalog = shown ?? MODEL_CATALOGS[model.provider];
  if (customServiceOf({ model }) !== null) {
    return catalog;
  }
  return [...catalog].sort((left, right) => left.presentation.order - right.presentation.order);
};

type ModelOptionParams = {
  readonly group: string;
  readonly model: CatalogModel;
  readonly hasManyServices: boolean;
};

const modelOptionOf = ({ group, model, hasManyServices }: ModelOptionParams): ModelAxisOption => {
  const service = customServiceOf({ model });
  if (service === null) {
    return { id: group, label: group, modelKey: model.key };
  }
  return {
    id: group,
    label: model.label,
    modelKey: model.key,
    ...(hasManyServices && { detail: service.title }),
  };
};

const selectionAxes = ({ model, catalog: shown }: SelectionAxesParams) => {
  const catalog = inShownOrder({ model, ...(shown != null && { catalog: shown }) });
  const services = new Set(
    catalog.map((candidate) => customServiceOf({ model: candidate })?.id ?? candidate.provider),
  );
  const groupModels = new Map<string, CatalogModel>();
  for (const candidate of catalog) {
    groupModels.set(candidate.presentation.group, candidate);
  }
  const activeGroup = model.presentation.group;
  const activeCheckpoint = model.presentation.checkpoint;
  const members = catalog.filter((candidate) => candidate.presentation.group === activeGroup);
  const versionModels = new Map<string, CatalogModel>();
  for (const member of members) {
    const current = versionModels.get(member.presentation.version);
    const keepsCheckpoint =
      current != null &&
      current.presentation.checkpoint === activeCheckpoint &&
      member.presentation.checkpoint !== activeCheckpoint;
    if (keepsCheckpoint) {
      continue;
    }
    versionModels.set(member.presentation.version, member);
  }
  const checkpointOptions = members.flatMap((candidate) => {
    const checkpoint = candidate.presentation.checkpoint;
    if (checkpoint == null || candidate.presentation.version !== model.presentation.version) {
      return [];
    }
    return [{ id: checkpoint, label: checkpoint, modelKey: candidate.key }];
  });
  return {
    model: {
      label: 'Model',
      options: [...groupModels.entries()].map(([group, candidate]) =>
        modelOptionOf({ group, model: candidate, hasManyServices: services.size > 1 }),
      ),
      activeId: activeGroup,
    },
    version:
      versionModels.size <= 1
        ? null
        : {
            label: 'Version',
            options: [...versionModels.entries()]
              .sort(([left], [right]) => left.localeCompare(right, 'en', { numeric: true }))
              .map(([label, candidate]) => ({
                id: label,
                label,
                modelKey: candidate.key,
              })),
            activeId: model.presentation.version,
          },
    checkpoint:
      checkpointOptions.length === 0
        ? null
        : {
            label: 'Variant',
            options: checkpointOptions,
            activeId: model.presentation.checkpoint ?? null,
          },
  };
};

const cursorToggles = ({
  model,
  thinking,
  fast,
}: CursorToggleParams): ReadonlyArray<ToggleAxis> => {
  const toggles: Array<ToggleAxis> = [];
  const hasThinking = new Set(model.combos.map((combo) => combo.thinking)).size > 1;
  if (hasThinking) {
    toggles.push({
      id: 'thinking',
      label: 'Thinking',
      active: thinking,
      canToggle: model.combos.some((combo) => combo.thinking === !thinking && combo.fast === fast),
    });
  }
  const hasFast = new Set(model.combos.map((combo) => combo.fast)).size > 1;
  if (hasFast) {
    toggles.push({
      id: 'fast',
      label: 'Fast',
      active: fast,
      canToggle: model.combos.some((combo) => combo.thinking === thinking && combo.fast === !fast),
    });
  }
  return toggles;
};

const cursorAxes = ({ model, selection, catalog }: CursorParams): ModelAxes => {
  const thinking = selection.toggles?.thinking ?? model.combos[0]?.thinking ?? false;
  const fast = selection.toggles?.fast ?? model.combos[0]?.fast ?? false;
  const hasEffort = model.combos.some((combo) => combo.effort != null);
  const effort = hasEffort
    ? {
        label: 'Effort',
        levels: CURSOR_EFFORT_ORDER.map((level) => ({
          level,
          available: model.combos.some(
            (combo) => combo.thinking === thinking && combo.fast === fast && combo.effort === level,
          ),
        })),
      }
    : null;
  return {
    ...selectionAxes({ model, ...(catalog != null && { catalog }) }),
    effort,
    variant: null,
    toggles: cursorToggles({ model, selection, thinking, fast }),
    requiresMaxMode: resolveCursorCombo({ model, selection }).maxMode,
  };
};

type VariantParams = {
  readonly model: Extract<CatalogModel, { provider: 'codex' }>;
  readonly selection: ModelSelection;
};

const variantAxis = ({ model, selection }: VariantParams): VariantAxis | null => {
  if (model.variants.length <= 1) {
    return null;
  }
  const active =
    model.variants.find((variant) => variant.id === selection.variant) ?? model.variants[0];
  if (active == null) {
    return null;
  }
  return {
    label: 'Variant',
    options: model.variants.map((variant) => ({ id: variant.id, label: variant.label })),
    activeId: active.id,
  };
};

export const modelAxes = ({ model, selection, catalog }: Params): ModelAxes => {
  const selections = selectionAxes({ model, ...(catalog != null && { catalog }) });
  switch (model.provider) {
    case 'anthropic':
      return {
        ...selections,
        effort:
          model.efforts.length === 0
            ? null
            : {
                label: 'Effort',
                levels: ANTHROPIC_EFFORT_ORDER.map((level) => ({
                  level,
                  available: model.efforts.includes(level),
                })),
              },
        variant: null,
        toggles: [],
        requiresMaxMode: false,
      };
    case 'codex':
      return {
        ...selections,
        effort: effortAxis({ label: 'Effort', efforts: model.efforts }),
        variant: variantAxis({ model, selection }),
        toggles: [],
        requiresMaxMode: false,
      };
    case 'cursor':
      return cursorAxes({ model, selection, ...(catalog != null && { catalog }) });
    case 'gemini':
    case 'copilot':
    case 'opencode':
    case 'openrouter':
    case 'moonshot':
    case 'custom':
    case 'acp':
      return {
        ...selections,
        effort: effortAxis({ label: 'Effort', efforts: model.efforts }),
        variant: null,
        toggles: [],
        requiresMaxMode: false,
      };
    default: {
      const exhaustive: never = model;
      throw new Error(`unknown catalog model: ${String(exhaustive)}`);
    }
  }
};
