import type { SpinePart } from '../sessionSpineTypes';

type Params = {
  readonly parts: ReadonlyArray<SpinePart>;
};

export const spineTextOf = ({ parts }: Params): string =>
  parts.map((part) => (part.kind === 'agent' ? part.label : part.text)).join('');
