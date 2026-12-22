export type FactRead = 'reading' | 'read' | 'failed';

export type FactReads = {
  readonly git: FactRead;
  readonly host: FactRead;
  readonly record?: FactRead;
};

type Params = {
  readonly hasValue: boolean;
  readonly hasError: boolean;
};

export const factReadOf = ({ hasValue, hasError }: Params): FactRead => {
  if (hasValue) {
    return 'read';
  }
  if (hasError) {
    return 'failed';
  }
  return 'reading';
};
