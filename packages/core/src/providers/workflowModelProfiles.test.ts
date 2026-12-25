import { describe, expect, it } from 'vitest';
import type { ModelRoutingProfile, WorkflowTaskProfile } from '@goodboy/types';
import { PROVIDER_IDS } from '@goodboy/types';
import type { WorkflowModelCandidate } from '../orchestrator/recommendWorkflowModel';
import { recommendWorkflowModel } from '../orchestrator/recommendWorkflowModel';
import { MODEL_CATALOGS } from './catalogs';
import { catalogDescriptor } from './catalogDescriptor';
import { workflowModelProfile } from './workflowModelProfiles';

const EXPLORATION_LIGHT: ModelRoutingProfile = {
  taskTypes: ['exploration'],
  preferredDifficulty: ['light'],
  evidence: 'curated',
};

const LIGHT_EXPLORATION: WorkflowTaskProfile = {
  taskType: 'exploration',
  difficulty: 'light',
  basis: 'agent',
};

type CandidateOverrides = Partial<WorkflowModelCandidate> &
  Pick<WorkflowModelCandidate, 'provider' | 'model'>;

const candidate = (overrides: CandidateOverrides): WorkflowModelCandidate => ({
  effort: 'medium',
  contextWindow: 200_000,
  costTier: 'mid',
  profile: null,
  price: { inputPerMtok: 3, outputPerMtok: 15 },
  ...overrides,
});

describe('workflowModelProfile', () => {
  it('assigns no curated profile to any catalog model', () => {
    for (const provider of PROVIDER_IDS) {
      for (const model of MODEL_CATALOGS[provider]) {
        expect(workflowModelProfile({ provider, model: model.key })).toBeNull();
      }
    }
  });

  it('keeps the descriptor routing field so a future entry reaches the comparator', () => {
    for (const provider of PROVIDER_IDS) {
      for (const model of MODEL_CATALOGS[provider]) {
        const descriptor = catalogDescriptor({ model });
        expect('routingProfile' in descriptor).toBe(true);
        expect(descriptor.routingProfile).toBeNull();
      }
    }
  });

  it('keeps a curated profile attached to the provider it was qualified for', () => {
    const result = recommendWorkflowModel({
      candidates: [
        candidate({
          provider: 'cursor',
          model: 'shared-id',
          price: { inputPerMtok: 1, outputPerMtok: 3 },
        }),
        candidate({
          provider: 'anthropic',
          model: 'shared-id',
          profile: EXPLORATION_LIGHT,
          price: { inputPerMtok: 8, outputPerMtok: 24 },
        }),
      ],
      profile: LIGHT_EXPLORATION,
      contextEstimate: null,
      targetTier: 'mid',
    });

    expect(result?.pick).toMatchObject({ provider: 'anthropic', model: 'shared-id' });
  });
});
