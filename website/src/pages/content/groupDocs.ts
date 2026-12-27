import featuresData from '../features/features.data.json';
import type { DocGroup } from './DocGroup';
import type { DocSummary } from './DocSummary';

type Params = {
  readonly docs: readonly DocSummary[];
};

export const groupDocs = ({ docs }: Params): readonly DocGroup[] => {
  const groups = featuresData.clusters.map((cluster) => ({
    id: cluster.id,
    title: cluster.title,
    docs: docs.filter((doc) => cluster.guides.some((guide) => guide.area === doc.area)),
  }));
  const placed = new Set(groups.flatMap((group) => group.docs.map((doc) => doc.area)));
  const rest = docs.filter((doc) => !placed.has(doc.area));
  return rest.length === 0 ? groups : [...groups, { id: 'more', title: 'More', docs: rest }];
};
