import type { ProviderRule } from '@goodboy/core/providers';

type NameParams = {
  readonly name: string;
};

type RuleCopy = Readonly<Record<ProviderRule, string>>;

const HELPERS: RuleCopy = {
  order: 'the Lead picks helpers, by order',
  load: 'the Lead picks helpers, by load',
};

export const RUN_MODEL_COPY = {
  helpers: HELPERS,
  label: 'Model',
  orchestrator: 'Orchestrator',
  pinned: 'pinned',
  auto: 'Auto',
  reason: 'The default from Settings. A pick here is for this run only.',
  changeDefault: 'Change the default in Every run',
  forThisRun: ({ name }: NameParams) => `${name} model`,
} as const;
