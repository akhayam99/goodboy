import { endings } from '../../../src-tauri/src/util/known_documents.json';

type Params = {
  readonly name: string;
};

const KNOWN_ENDINGS: ReadonlySet<string> = new Set(endings);

export const isKnownDocument = ({ name }: Params): boolean => {
  const dot = name.lastIndexOf('.');
  return dot > 0 && KNOWN_ENDINGS.has(name.slice(dot + 1).toLowerCase());
};
