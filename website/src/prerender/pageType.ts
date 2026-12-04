import type { PageKind } from './PageMeta';

type Params = {
  readonly kind: PageKind;
};

export const pageType = ({ kind }: Params): string => kind.replaceAll('-', '_');
