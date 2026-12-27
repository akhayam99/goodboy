type EntryParams = {
  readonly scope?: string;
  readonly index: number;
};

type StepParams = {
  readonly entryKey: string;
  readonly stepKey: string;
};

type DoneParams = {
  readonly groupKey: string;
};

export const runFoldKeys = {
  entry: ({ scope = '', index }: EntryParams): string => `${scope}request:${index}`,
  step: ({ entryKey, stepKey }: StepParams): string => `${entryKey}/${stepKey}`,
  done: ({ groupKey }: DoneParams): string => `${groupKey}/done`,
} as const;
