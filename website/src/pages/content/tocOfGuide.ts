import type { Guide } from './Guide';
import type { TocItem } from './TocItem';

type Params = {
  readonly guide: Guide;
};

export const tocOfGuide = ({ guide }: Params): readonly TocItem[] => [
  ...guide.sections.map((section) => ({ id: section.id, title: section.heading })),
  ...(guide.faq === undefined ? [] : [{ id: 'guide-faq', title: guide.faq.heading }]),
];
