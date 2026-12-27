import { NAMES } from '../../../shared/utils/names';
import type { StartShape } from '../../../store/slices/sessionDraft/state';

type ShapeCard = Readonly<{
  what: string;
}>;

type NameParams = {
  readonly name: string;
};

type CountParams = {
  readonly count: number;
};

type RolesParams = {
  readonly roles: string;
  readonly count: number;
};

type CheckParams = {
  readonly name: string;
  readonly check: string;
};

export const START_KIND_COPY = {
  plan: {
    leadLine: 'The Lead writes a plan first, then starts the agents it needs.',
    followLine: ({ count }: CountParams) =>
      count === 1
        ? 'The Lead runs its one step as written.'
        : `The Lead runs the ${count} steps as written.`,
    adaptLine: ({ name }: NameParams) =>
      `The Lead starts from ${name} and says why when it changes a step.`,
    checksFirst: ({ name, check }: CheckParams) => `${name} checks first: ${check}`,
  },
  guidance: {
    label: 'Hint',
    add: 'Add a hint',
    title: 'Hint for this run',
    reader: 'Read by the Lead and the agents it starts.',
    field: 'Hint text',
    placeholder: 'Rules this run should follow',
    useDefault: 'Use the default',
    none: 'No hint',
    makeDefault: 'Make this the default',
    defaultBlock: 'Default',
    sessionBlock: 'For this session',
    defaultSource: ({ name }: NameParams) => `from ${name}`,
    defaultEmpty: ({ name }: NameParams) => `None. ${name} has no default hint yet.`,
    sameAsDefault: 'Same as the default',
    custom: 'Custom for this session',
    off: 'Off for this session',
    isSet: 'set',
    isNone: 'none',
    saveFailed: "Couldn't save the default. Try again.",
    changedElsewhere: 'The default changed in another window. Press again to replace it.',
  },
  goal: NAMES.goal,
  goalPlaceholder: 'Describe the goal, or pick one from Tasks',
  goalSpoken: 'Describe the goal',
  goalSlim: 'Describe the next goal',
  pickTask: 'Pick from Tasks',
  where: {
    label: 'Projects',
    auto: 'Auto picks',
    count: ({ count }: CountParams) => `${count}`,
  },
  searchTasks: 'Search tasks',
  noTasks: 'No open tasks in this workspace',
  removeTask: ({ name }: NameParams) => `Remove ${name}`,
  preset: 'Workflow',
  presetSteps: 'Workflow steps',
  keepSteps: 'Keep its steps as written',
  useWorkflow: 'Use a workflow',
  workflowCalls: ({ roles, count }: RolesParams) =>
    `${count === 1 ? '1 step' : `${count} steps`}: ${roles}`,
  removeWorkflow: 'Remove the workflow',
  clearWorkflow: ({ name }: NameParams) => `Remove ${name}`,
  noWorkflows: 'No workflows yet. Press New workflow on the Workflows page to make one.',
  suggestion: {
    group: 'Workflow suggestion',
    fits: 'fits this goal',
    use: 'Use it',
    hide: 'Hide the suggestion',
  },
  starting: 'Starting',
  discard: 'Discard',
  reset: 'Reset',
  goalNeeded: 'Write the goal first.',
  failed: "Couldn't start the run",
  shapes: {
    preset: {
      what: 'The Lead follows a saved workflow as its plan.',
    },
    autoAgent: {
      what: 'The Lead plans it and starts the agents it needs, under your limit.',
    },
  } satisfies Record<StartShape, ShapeCard>,
} as const;
