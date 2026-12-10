import type { Workflow } from '@goodboy/types';
import { AGENT_KIND_META, classifyStep } from '../../agent-kind';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import { liveStepsOf } from './liveStepsOf';

type Params = {
  readonly workflow: Workflow;
};

export const workflowRolesOf = ({ workflow }: Params): string | null => {
  const steps = liveStepsOf({ workflow });
  if (steps.length === 0) {
    return null;
  }
  const roles = [...new Set(steps.map((step) => AGENT_KIND_META[classifyStep({ step })].noun))];
  return START_KIND_COPY.workflowCalls({ roles: roles.join(', '), count: steps.length });
};
