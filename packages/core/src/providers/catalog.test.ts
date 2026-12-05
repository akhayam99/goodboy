import { describe, expect, it } from 'vitest';
import type {
  CatalogModel,
  EffortLevel,
  ModelFamily,
  ModelSelection,
  ProviderId,
} from '@goodboy/types';
import { PROVIDER_IDS } from '@goodboy/types';

const BUILT_IN_PROVIDER_IDS = PROVIDER_IDS.filter((id) => id !== 'custom' && id !== 'acp');
import { PROVIDER_CAPABILITIES } from './capabilities';
import { MODEL_CATALOGS } from './catalogs';
import { ANTHROPIC_AGENT_MODEL_IDS } from './claude/agent-model-ids';
import { CODEX_AGENT_MODEL_IDS } from './codex/agent-model-ids';
import { CURSOR_AGENT_MODEL_IDS } from './cursor/agent-model-ids';
import { COPILOT_AGENT_MODEL_IDS } from './copilot/agent-model-ids';
import { GEMINI_AGENT_MODEL_IDS } from './gemini/agent-model-ids';
import { MOONSHOT_AGENT_MODEL_IDS } from './moonshot/agent-model-ids';
import { OPENCODE_AGENT_MODEL_IDS } from './opencode/agent-model-ids';
import { OPENROUTER_AGENT_MODEL_IDS } from './openrouter/agent-model-ids';
import { resolveModelArgs } from './resolveModelArgs';
import { resolveModelForProvider } from './model-map';
import { resolveStoredModelSelection } from './resolveStoredModelSelection';
import { getCheapModel } from './cli-defaults';

const ACCEPTED_IDS = {
  anthropic: ANTHROPIC_AGENT_MODEL_IDS,
  cursor: CURSOR_AGENT_MODEL_IDS,
  codex: CODEX_AGENT_MODEL_IDS,
  gemini: GEMINI_AGENT_MODEL_IDS,
  copilot: COPILOT_AGENT_MODEL_IDS,
  opencode: OPENCODE_AGENT_MODEL_IDS,
  openrouter: OPENROUTER_AGENT_MODEL_IDS,
  moonshot: MOONSHOT_AGENT_MODEL_IDS,
  custom: [],
  acp: [],
} satisfies Readonly<Record<ProviderId, ReadonlyArray<string>>>;

type AssertParams = {
  readonly provider: ProviderId;
  readonly selection: ModelSelection;
};

const emittedModel = ({ provider, selection }: AssertParams): string => {
  const args = resolveModelArgs({ provider, selection }).args;
  const id = args[1];
  if (id == null) {
    throw new Error(`missing model argument for ${provider}`);
  }
  return id;
};

type TokensParams = {
  readonly text: string;
};

const tokensOf = ({ text }: TokensParams): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .split(/[-/\s]+/)
    .filter((token) => token !== '');

type CrossParams = {
  readonly provider: ProviderId;
  readonly model: CatalogModel;
};

const selectionsFor = ({ model }: CrossParams): ReadonlyArray<ModelSelection> => {
  switch (model.provider) {
    case 'anthropic':
      return model.efforts.length > 0
        ? model.efforts.map((effort) => ({ key: model.key, effort }))
        : [{ key: model.key }];
    case 'codex':
      return model.variants.flatMap((variant) =>
        model.efforts.map((effort) => ({ key: model.key, effort, variant: variant.id })),
      );
    case 'cursor':
      return model.combos.map((combo) => ({
        key: model.key,
        ...(combo.effort != null && { effort: combo.effort }),
        toggles: { thinking: combo.thinking, fast: combo.fast },
      }));
    case 'gemini':
    case 'copilot':
    case 'opencode':
    case 'openrouter':
    case 'moonshot':
    case 'custom':
    case 'acp':
      return model.efforts.length > 0
        ? model.efforts.map((effort) => ({ key: model.key, effort }))
        : [{ key: model.key }];
    default: {
      const exhaustive: never = model;
      throw new Error(`unknown model: ${exhaustive}`);
    }
  }
};

describe('model catalogs', () => {
  it('only emits ids accepted by each provider fixture', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      for (const model of MODEL_CATALOGS[provider]) {
        for (const selection of selectionsFor({ provider, model })) {
          expect(ACCEPTED_IDS[provider]).toContain(emittedModel({ provider, selection }));
        }
      }
    }
  });

  it('enforces structural invariants and picker reachability', () => {
    const efforts = new Set<EffortLevel>(['minimal', 'low', 'medium', 'high', 'xhigh', 'max']);
    const cursorSlugs = new Set<string>();
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      const catalog = MODEL_CATALOGS[provider];
      expect(new Set(catalog.map((model) => model.key)).size).toBe(catalog.length);
      expect(PROVIDER_CAPABILITIES[provider].models.map((model) => model.id)).toEqual(
        catalog.map((model) => model.key),
      );
      for (const model of catalog) {
        if (model.provider === 'codex') {
          expect(model.variants.length).toBeGreaterThan(0);
        }
        if (model.provider === 'cursor') {
          for (const combo of model.combos) {
            expect(combo.effort === null || efforts.has(combo.effort)).toBe(true);
            expect(cursorSlugs.has(combo.slug)).toBe(false);
            cursorSlugs.add(combo.slug);
          }
        }
      }
    }
  });

  it('keeps presentation order unique and grouped models in one family per provider', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      const catalog = MODEL_CATALOGS[provider];
      expect(new Set(catalog.map((model) => model.presentation.order)).size).toBe(catalog.length);
      const familyByGroup = new Map<string, ModelFamily>();
      for (const model of catalog) {
        const group = model.presentation.group;
        const family = familyByGroup.get(group);
        if (family != null) {
          expect(model.presentation.family).toBe(family);
          continue;
        }
        familyByGroup.set(group, model.presentation.family);
      }
    }
  });

  it('names every catalog entry by the chips the picker shows for it', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
      for (const model of catalog) {
        const { group, version, checkpoint, family } = model.presentation;
        expect(group, `${provider}/${model.key} declares no group`).not.toBe('');
        expect(version, `${provider}/${model.key} declares no version`).not.toBe('');
        const chips = `${group} ${version} ${checkpoint ?? ''}`;
        const identity = [...tokensOf({ text: chips }), ...tokensOf({ text: family })];
        for (const token of tokensOf({ text: model.label })) {
          expect(
            identity,
            `${provider}/${model.key}: "${model.label}" says more than "${chips.trim()}"`,
          ).toContain(token);
        }
        const spoken = [...tokensOf({ text: model.label }), ...tokensOf({ text: family })];
        for (const token of tokensOf({ text: group })) {
          expect(
            spoken,
            `${provider}/${model.key}: group "${group}" is absent from "${model.label}"`,
          ).toContain(token);
        }
      }
    }
  });

  it('keeps every group member reachable by a distinct chip path', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      const claimed = new Map<string, string>();
      const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
      for (const model of catalog) {
        const { group, version, checkpoint } = model.presentation;
        const chip = `${group} · ${version}${checkpoint == null ? '' : ` · ${checkpoint}`}`;
        expect(
          claimed.get(chip),
          `${provider}: "${chip}" is claimed by both ${claimed.get(chip)} and ${model.key}`,
        ).toBeUndefined();
        claimed.set(chip, model.key);
      }
    }
  });

  it('pins the cursor combos that require Max Mode', () => {
    const maxModeSlugs: Array<string> = [];
    for (const model of MODEL_CATALOGS.cursor) {
      for (const combo of model.combos) {
        if (combo.maxMode) {
          maxModeSlugs.push(combo.slug);
        }
      }
    }
    maxModeSlugs.sort();
    expect(maxModeSlugs).toEqual([
      'claude-fable-5-1-thinking-high',
      'claude-fable-5-1-thinking-low',
      'claude-fable-5-1-thinking-max',
      'claude-fable-5-1-thinking-medium',
      'claude-fable-5-1-thinking-xhigh',
      'claude-fable-5-2-high',
      'claude-fable-5-2-low',
      'claude-fable-5-2-max',
      'claude-fable-5-2-medium',
      'claude-fable-5-2-xhigh',
      'claude-fable-5-thinking-high',
      'claude-fable-5-thinking-low',
      'claude-fable-5-thinking-max',
      'claude-fable-5-thinking-medium',
      'claude-fable-5-thinking-xhigh',
      'claude-haiku-5-5-high',
      'claude-haiku-5-5-low',
      'claude-haiku-5-5-max',
      'claude-haiku-5-5-medium',
      'claude-haiku-5-5-thinking-high',
      'claude-haiku-5-5-thinking-low',
      'claude-haiku-5-5-thinking-max',
      'claude-haiku-5-5-thinking-medium',
      'claude-haiku-5-5-thinking-xhigh',
      'claude-haiku-5-5-xhigh',
      'claude-opus-4-7-thinking-high',
      'claude-opus-4-8-thinking-high',
      'claude-opus-5-5-high',
      'claude-opus-5-5-low',
      'claude-opus-5-5-max',
      'claude-opus-5-5-medium',
      'claude-opus-5-5-xhigh',
      'claude-opus-5-low',
      'claude-opus-5-thinking-high',
      'claude-sonnet-5-high',
      'claude-sonnet-5-thinking-high',
      'claude-sonnet-5-thinking-xhigh',
      'claude-sonnet-5-xhigh',
      'gpt-5.5-high',
      'gpt-5.5-medium',
      'gpt-5.6-luna-high',
      'gpt-5.6-luna-medium',
      'gpt-5.6-sol-high',
      'gpt-5.6-terra-high',
      'gpt-5.6-terra-xhigh',
      'grok-4.7-medium',
      'grok-4.7-medium-fast',
      'kimi-k2.7-code',
      'kimi-k3-high',
      'kimi-k3-low',
      'kimi-k3-max',
      'muse-spark-1.3-high',
      'muse-spark-1.3-low',
      'muse-spark-1.3-max',
      'muse-spark-1.3-medium',
      'muse-spark-1.3-xhigh',
    ]);
  });

  it('clamps to the nearest lower effort and reports the change', () => {
    expect(
      resolveModelArgs({
        provider: 'anthropic',
        selection: { key: 'opus-4.6', effort: 'xhigh' },
      }),
    ).toEqual({
      args: ['--model', 'claude-opus-4-6', '--effort', 'high'],
      clamped: { requested: 'xhigh', applied: 'high' },
    });
  });

  it('keeps a bare Codex family id unrepresentable', () => {
    const emitted = codexCatalogIds({});
    expect(emitted).not.toContain('gpt-5.6');
    expect(emitted).not.toContain('gpt-6');
    expect(emitted).toEqual(CODEX_AGENT_MODEL_IDS);
  });

  it.each(['low', 'medium', 'high', 'xhigh', 'max'] satisfies ReadonlyArray<EffortLevel>)(
    'emits the Astra cli id with %s effort',
    (effort) => {
      expect(
        resolveModelArgs({
          provider: 'codex',
          selection: { key: 'gpt-6', variant: 'astra', effort },
        }),
      ).toEqual({ args: ['-m', 'gpt-6-astra', '-c', `model_reasoning_effort="${effort}"`] });
    },
  );

  it('emits the GPT-6.1 Sol cli id with its effort', () => {
    expect(
      resolveModelArgs({
        provider: 'codex',
        selection: { key: 'gpt-6.1-sol', effort: 'max' },
      }),
    ).toEqual({ args: ['-m', 'gpt-6.1-sol', '-c', 'model_reasoning_effort="max"'] });
  });

  it('routes every spawnable id back to the model that owns it', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      for (const model of MODEL_CATALOGS[provider]) {
        for (const selection of selectionsFor({ provider, model })) {
          const emitted = emittedModel({ provider, selection });
          expect(resolveModelForProvider({ provider, modelId: emitted })).toBe(model.key);
        }
      }
    }
  });

  it('keeps every provider cheap model spawnable as itself', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      const cheap = getCheapModel(provider);
      const direct = resolveStoredModelSelection({ provider, id: cheap }).selection;
      const routed = resolveModelForProvider({ provider, modelId: cheap });
      const restored = resolveStoredModelSelection({ provider, id: routed }).selection;
      expect(emittedModel({ provider, selection: restored })).toBe(
        emittedModel({ provider, selection: direct }),
      );
    }
  });

  it('throws when a provider cannot recognize a model key', () => {
    expect(() =>
      resolveModelArgs({
        provider: 'codex',
        selection: { key: 'gpt-99', effort: 'high' },
      }),
    ).toThrow('unknown model key for codex: gpt-99');
  });
});

type CatalogIdsParams = Record<string, never>;

const codexCatalogIds = ({}: CatalogIdsParams): ReadonlyArray<string> => {
  return MODEL_CATALOGS.codex.flatMap((model) => {
    if (model.provider !== 'codex') {
      return [];
    }
    return model.variants.map((variant) => variant.cliId);
  });
};
