import type { Crumb } from '../lib/Crumb';

export type PageKind =
  | 'home'
  | 'features'
  | 'guide'
  | 'guides-index'
  | 'docs-index'
  | 'doc'
  | 'changelog-index'
  | 'release'
  | 'legal'
  | 'not-found';

export type PageMeta = {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly ogType: 'website' | 'article';
  readonly kind: PageKind;
  readonly crumbs: readonly Crumb[];
  readonly published?: string;
  readonly lastmod?: string;
  readonly isIndexed: boolean;
};
