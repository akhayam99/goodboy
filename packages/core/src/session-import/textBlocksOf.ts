import { asRecord } from '../asRecord';
import { stringField } from './stringField';

type Params = {
  readonly content: unknown;
  readonly types: ReadonlySet<string>;
};

export const textBlocksOf = ({ content, types }: Params): ReadonlyArray<string> => {
  if (typeof content === 'string') {
    return [content];
  }
  if (!Array.isArray(content)) {
    return [];
  }
  return content.flatMap((entry: unknown) => {
    const block = asRecord({ value: entry });
    const type = stringField({ record: block, key: 'type' });
    const text = stringField({ record: block, key: 'text' });
    return type !== null && types.has(type) && text !== null ? [text] : [];
  });
};
