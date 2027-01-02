import type { StudioKind } from '../../../store';

type Params = {
  readonly kind: StudioKind;
};

const KINDS: ReadonlySet<StudioKind> = new Set(['inbox', 'chat', 'calendar']);

export const hasSidePanelOf = ({ kind }: Params): boolean => KINDS.has(kind);
