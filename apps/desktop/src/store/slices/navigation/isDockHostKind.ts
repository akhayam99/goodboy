import type { StudioKind } from './studio';

type Params = {
  readonly kind: StudioKind | null;
};

const HOSTS: ReadonlySet<StudioKind> = new Set(['inbox', 'chat', 'mail', 'team', 'calendar']);

export const isDockHostKind = ({ kind }: Params): boolean => kind !== null && HOSTS.has(kind);
