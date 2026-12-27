type EntryParams = {
  readonly index: number;
};

type StepParams = EntryParams & {
  readonly stepKey: string;
};

type DoneParams = {
  readonly groupKey: string;
};

export const runFoldKeys = {
  entry: ({ index }: EntryParams): string => `request:${index}`,
  step: ({ index, stepKey }: StepParams): string => `request:${index}/${stepKey}`,
  done: ({ groupKey }: DoneParams): string => `${groupKey}/done`,
} as const;
