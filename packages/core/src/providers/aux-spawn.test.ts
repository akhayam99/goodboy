import { describe, expect, it } from 'vitest';
import {
  PROVIDER_IDS,
  brandId,
  type CatalogModel,
  type CustomProviderId,
  type IsoDateTime,
  type ProviderId,
} from '@goodboy/types';
import { setCustomProviders } from './custom/customCatalog';

const BUILT_IN_PROVIDER_IDS = PROVIDER_IDS.filter((id) => id !== 'custom' && id !== 'acp');
import { runAuxOneShot } from './aux-spawn';
import { ProviderRunError } from './failure/ProviderRunError';
import { cliModelId } from './cliModelId';
import { getCheapModel } from './cli-defaults';
import { MODEL_CATALOGS } from './catalogs';
import { ANTHROPIC_AGENT_MODEL_IDS } from './claude/agent-model-ids';
import { CODEX_AGENT_MODEL_IDS } from './codex/agent-model-ids';
import { CURSOR_AGENT_MODEL_IDS } from './cursor/agent-model-ids';
import { COPILOT_AGENT_MODEL_IDS } from './copilot/agent-model-ids';
import { GEMINI_AGENT_MODEL_IDS } from './gemini/agent-model-ids';
import { MOONSHOT_AGENT_MODEL_IDS } from './moonshot/agent-model-ids';
import { OPENCODE_AGENT_MODEL_IDS } from './opencode/agent-model-ids';
import { OPENROUTER_AGENT_MODEL_IDS } from './openrouter/agent-model-ids';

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

const capture = () => {
  const seen: Array<Record<string, unknown>> = [];
  const invokeFn = async <T>(_cmd: string, args?: Record<string, unknown>): Promise<T> => {
    seen.push((args?.['args'] as Record<string, unknown>) ?? {});
    return { stdout: '', stderr: '', exitCode: 0 } as T;
  };
  return { seen, invokeFn };
};

type ExpectedCliIdParams = {
  readonly model: CatalogModel;
};

const expectedCliId = ({ model }: ExpectedCliIdParams): string => {
  switch (model.provider) {
    case 'anthropic':
    case 'gemini':
    case 'copilot':
    case 'opencode':
    case 'openrouter':
    case 'moonshot':
    case 'custom':
    case 'acp':
      return model.cliId;
    case 'codex':
      return model.variants[0]?.cliId ?? '';
    case 'cursor':
      return model.combos.find((combo) => combo.maxMode === false)?.slug ?? 'auto';
    default: {
      const exhaustive: never = model;
      throw new Error(`unknown catalog model: ${String(exhaustive)}`);
    }
  }
};

describe('runAuxOneShot', () => {
  it('sends the cli id, never the catalog key', async () => {
    const { seen, invokeFn } = capture();

    await runAuxOneShot({
      providerId: 'anthropic',
      model: 'haiku-4.5',
      binary: 'claude',
      userMessage: 'u',
      systemPrompt: 's',
      invokeFn,
    });

    expect(seen[0]?.['model']).toBe('claude-haiku-4-5');
  });

  it('passes through an id that is not a catalog key', async () => {
    const { seen, invokeFn } = capture();

    await runAuxOneShot({
      providerId: 'anthropic',
      model: 'claude-sonnet-4-6',
      binary: 'claude',
      userMessage: 'u',
      systemPrompt: 's',
      invokeFn,
    });

    expect(seen[0]?.['model']).toBe('claude-sonnet-4-6');
  });

  it('degrades a max-only cursor catalog model to auto', async () => {
    const { seen, invokeFn } = capture();

    await runAuxOneShot({
      providerId: 'cursor',
      model: 'opus-5',
      binary: 'cursor-agent',
      userMessage: 'u',
      systemPrompt: 's',
      invokeFn,
    });

    expect(seen[0]?.['model']).toBe('auto');
  });

  it('sends the endpoint with a custom side job and with no other provider', async () => {
    setCustomProviders({
      providers: [
        {
          id: brandId<CustomProviderId>({ value: 'prov-harborline' }),
          name: 'Harborline gateway',
          baseUrl: 'https://llm.harborline.dev/v1',
          createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
          models: [
            {
              id: 'harbor-large',
              label: 'harbor-large',
              isEnabled: true,
              inputPerMtok: null,
              outputPerMtok: null,
            },
          ],
        },
      ],
    });
    const { seen, invokeFn } = capture();
    const base = { binary: 'opencode', userMessage: 'hi', systemPrompt: 'you summarize', invokeFn };

    await runAuxOneShot({ ...base, providerId: 'custom', model: 'prov-harborline/harbor-large' });
    await runAuxOneShot({ ...base, providerId: 'opencode', model: 'opencode/big-pickle' });
    setCustomProviders({ providers: [] });

    expect(seen[0]?.['customRun']).toMatchObject({ providerId: 'prov-harborline' });
    expect(seen[0]?.['model']).toBe('custom-prov-harborline/harbor-large');
    expect(seen[1]).not.toHaveProperty('customRun');
  });

  it('omits workingDir when it is absent', async () => {
    const { seen, invokeFn } = capture();

    await runAuxOneShot({
      providerId: 'codex',
      model: getCheapModel('codex'),
      binary: 'codex',
      userMessage: 'u',
      systemPrompt: 's',
      invokeFn,
    });

    expect(seen[0]).not.toHaveProperty('workingDir');
  });
});

describe('cliModelId', () => {
  it('maps the anthropic cheap catalog key to its spawnable cli id', () => {
    expect(getCheapModel('anthropic')).toBe('haiku-5.5');
    expect(cliModelId({ provider: 'anthropic', model: 'haiku-4.5' })).toBe('claude-haiku-4-5');
  });

  it('resolves every provider cheap model to an id that provider cli accepts', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      const cheapModel = getCheapModel(provider);
      const mapped = cliModelId({ provider, model: cheapModel });
      expect(ACCEPTED_IDS[provider]).toContain(mapped);
      const catalogEntry = MODEL_CATALOGS[provider].find((model) => model.key === cheapModel);
      if (catalogEntry == null) {
        expect(mapped).toBe(cheapModel);
        continue;
      }
      const expected = expectedCliId({ model: catalogEntry });
      expect(mapped).toBe(expected);
      if (cheapModel !== expected) {
        expect(mapped).not.toBe(cheapModel);
      }
    }
  });

  it('is idempotent, so a resolved id survives a second pass', () => {
    for (const provider of BUILT_IN_PROVIDER_IDS) {
      for (const model of MODEL_CATALOGS[provider]) {
        const once = cliModelId({ provider, model: model.key });
        expect(cliModelId({ provider, model: once })).toBe(once);
      }
    }
  });

  it('rejects with a timed out error when the job went quiet, not a silent null exit', async () => {
    const invokeFn = async <T>(): Promise<T> =>
      ({ stdout: '', stderr: '', exitCode: null, isTimedOut: true }) as T;

    await expect(
      runAuxOneShot({
        providerId: 'anthropic',
        model: 'haiku-4.5',
        binary: 'claude',
        userMessage: 'u',
        systemPrompt: 's',
        invokeFn,
      }),
    ).rejects.toMatchObject({
      name: ProviderRunError.name,
      failure: { providerId: 'anthropic', cause: { kind: 'timeout' } },
    });
  });

  it('hands back a result that did not time out', async () => {
    const invokeFn = async <T>(): Promise<T> =>
      ({ stdout: 'ok', stderr: '', exitCode: 0, isTimedOut: false }) as T;

    const result = await runAuxOneShot({
      providerId: 'anthropic',
      model: 'haiku-4.5',
      binary: 'claude',
      userMessage: 'u',
      systemPrompt: 's',
      invokeFn,
    });

    expect(result.stdout).toBe('ok');
  });
});
