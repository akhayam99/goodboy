import { ADE_GUIDE } from './adeGuide';
import type { TocItem } from './TocItem';

export const ADE_TOC: readonly TocItem[] = [
  { id: 'ade-names', title: ADE_GUIDE.names.heading },
  { id: 'ade-compare', title: ADE_GUIDE.compare.heading },
  { id: 'ade-jobs', title: ADE_GUIDE.jobs.heading },
  { id: 'ade-choose', title: ADE_GUIDE.choose.heading },
  { id: 'ade-guides', title: ADE_GUIDE.guides.heading },
  { id: 'guide-faq', title: ADE_GUIDE.faq.heading },
];
