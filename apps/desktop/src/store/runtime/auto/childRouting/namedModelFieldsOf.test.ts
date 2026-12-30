import { describe, expect, it } from 'vitest';
import { formatWorkflowModelMenu, modelMenuName } from '@goodboy/core/orchestrator';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import { PROVIDER_IDS } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import type { RoutingRequest } from '../ports';
import { namedModelFieldsOf } from './namedModelFieldsOf';

type NamingParams = {
  readonly model: string;
};

const requestNaming = ({ model }: NamingParams): RoutingRequest => ({
  sessionId: aSession({}).id,
  role: 'reviewer',
  fields: { model },
  promptText: 'review the ledger export in ledger-core',
  isModelNamed: true,
  isInBrowser: false,
});

describe('the name the Lead writes back for a model', () => {
  it('resolves every model the menu prints to the same provider and model', () => {
    for (const provider of PROVIDER_IDS) {
      for (const model of MODEL_CATALOGS[provider]) {
        const printed = modelMenuName({ provider, model: model.key });
        const routed = namedModelFieldsOf({
          request: requestNaming({ model: printed }),
          providers: PROVIDER_IDS,
        });

        expect(routed.namedPick).toEqual({ provider, key: model.key });
      }
    }
  });

  it('prints the same name in the menu rows', () => {
    const menu = formatWorkflowModelMenu({
      options: [
        {
          provider: 'anthropic',
          model: 'sonnet-5.5',
          label: 'Sonnet 5.5',
          efforts: [],
          taskTypes: [],
          preferredDifficulty: [],
          contextWindow: 0,
          price: null,
        },
      ],
    });

    expect(menu).toContain(modelMenuName({ provider: 'anthropic', model: 'sonnet-5.5' }));
  });

  it('resolves a display name to the only provider that offers it', () => {
    const routed = namedModelFieldsOf({
      request: requestNaming({ model: 'Sonnet 5.5' }),
      providers: ['anthropic', 'codex'],
    });

    expect(routed.namedPick).toEqual({ provider: 'anthropic', key: 'sonnet-5.5' });
  });
});
