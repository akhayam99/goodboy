export const STABLE_REFERENCE_KINDS = [
  'agent',
  'question',
  'comment',
  'pr',
  'plan',
  'doc',
  'file',
] as const;

export type StableReferenceKind = (typeof STABLE_REFERENCE_KINDS)[number];

export type StableReference = {
  readonly kind: StableReferenceKind;
  readonly id: string;
  readonly label: string;
};

type ReferenceParams = {
  readonly text: string;
};

const SHAPE = /^([a-z]{2,16}):([^|\n]+)\|(.+)$/;

const knownKindOf = ({ text }: ReferenceParams): StableReferenceKind | null =>
  STABLE_REFERENCE_KINDS.find((known) => known === text) ?? null;

export const readStableReference = ({ text }: ReferenceParams): StableReference | null => {
  const match = SHAPE.exec(text.trim());
  if (match === null) {
    return null;
  }
  const kind = knownKindOf({ text: match[1] ?? '' });
  if (kind === null) {
    return null;
  }
  return { kind, id: match[2] ?? '', label: match[3] ?? '' };
};

export const referenceLabelOf = ({ text }: ReferenceParams): string | null =>
  SHAPE.exec(text.trim())?.[3] ?? null;
