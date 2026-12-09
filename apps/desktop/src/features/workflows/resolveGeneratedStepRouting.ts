import {
  hintedRoutingOutcome,
  parseWorkflowRoutingProposal,
  type WorkflowRoutingWireFields,
} from '@goodboy/core/orchestrator';
import { weightOfDifficulty } from '@goodboy/core/providers';
import { isEffortLevel } from '@goodboy/types';
import type { AgentEffort, ProviderId, StepSize, WorkflowTaskProfile } from '@goodboy/types';
import { stepSizeOfWeight } from './engine/stepSizeOfWeight';

export type GeneratedStepPick = {
  readonly size: StepSize | null;
  readonly effort: AgentEffort | null;
};

export type GeneratedStepRouting = {
  readonly pick: GeneratedStepPick | null;
  readonly taskProfile: WorkflowTaskProfile | null;
};

type Params = {
  readonly routing: WorkflowRoutingWireFields | undefined;
  readonly promptPrefix: string;
  readonly emittingProvider: ProviderId;
};

type EmittedEffortParams = {
  readonly routing: WorkflowRoutingWireFields | undefined;
};

const emittedEffortOf = ({ routing }: EmittedEffortParams): AgentEffort | null => {
  const raw = routing?.effort;
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  return isEffortLevel(trimmed) ? trimmed : null;
};

type StoredProfileParams = {
  readonly profile: WorkflowTaskProfile;
};

const storedProfile = ({ profile }: StoredProfileParams): WorkflowTaskProfile | null => {
  if (profile.basis === 'unknown') {
    return null;
  }
  return profile;
};

export const resolveGeneratedStepRouting = ({
  routing,
  promptPrefix,
  emittingProvider,
}: Params): GeneratedStepRouting => {
  const outcome = hintedRoutingOutcome({
    outcome: parseWorkflowRoutingProposal({ fields: routing ?? {}, emittingProvider }),
    promptText: promptPrefix,
  });
  const profile = outcome.kind === 'valid' ? outcome.proposal.profile : outcome.profile;
  const taskProfile = storedProfile({ profile });
  const weight = weightOfDifficulty({ difficulty: profile.difficulty });
  const effort =
    outcome.kind === 'valid' ? outcome.proposal.pick.effort : emittedEffortOf({ routing });
  if (weight === null && effort === null) {
    return { pick: null, taskProfile };
  }
  return {
    pick: {
      size: weight === null ? null : stepSizeOfWeight({ weight }),
      effort,
    },
    taskProfile,
  };
};
