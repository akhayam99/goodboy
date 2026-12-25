import { asRecord } from '../../asRecord';

type Params = {
  readonly text: string;
};

type ValueParams = {
  readonly value: unknown;
};

const textAt = ({ value }: ValueParams): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

export const reasonInJson = ({ text }: Params): string => {
  if (!text.startsWith('{')) {
    return text;
  }
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    return text;
  }
  const record = asRecord({ value: parsed });
  const error = asRecord({ value: record?.['error'] });
  return (
    textAt({ value: error?.['message'] }) ??
    textAt({ value: record?.['error'] }) ??
    textAt({ value: record?.['detail'] }) ??
    textAt({ value: record?.['message'] }) ??
    text
  );
};
