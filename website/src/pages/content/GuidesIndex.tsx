import { SITE } from '../../lib/site';
import type { Crumb } from '../../lib/Crumb';
import { ADE_GUIDE } from './adeGuide';
import { ContentPage } from './ContentPage';
import type { Guide } from './Guide';
import { GUIDE_GROUPS } from './GUIDE_GROUPS';
import { IndexGroup } from './IndexGroup';

const ADE_ITEM = {
  href: SITE.ade,
  title: ADE_GUIDE.title,
  text: 'What an ADE does, how it differs from an IDE and when you need one.',
};

type Props = {
  readonly crumbs: readonly Crumb[];
  readonly guides: readonly Guide[];
};

export const GuidesIndex = ({ crumbs, guides }: Props) => {
  const placed: readonly string[] = GUIDE_GROUPS.flatMap((group) => [...group.paths]);
  const missing = guides.filter((guide) => !placed.includes(guide.path));
  if (missing.length > 0) {
    throw new Error(`GUIDE_GROUPS misses ${missing.map((guide) => guide.path).join(', ')}`);
  }
  return (
    <ContentPage
      crumbs={crumbs}
      title="Guides to running AI coding agents"
      lead="Each guide answers one question you hit when coding agents do real work: running several at once, keeping them apart, passing context, reviewing what they ship and keeping the bill down."
      isWide
      time="gold"
    >
      <div className="ixGroups">
        {GUIDE_GROUPS.map((group) => (
          <IndexGroup
            key={group.id}
            id={group.id}
            title={group.title}
            items={[
              ...(group.id === 'start' ? [ADE_ITEM] : []),
              ...group.paths.flatMap((path) =>
                guides
                  .filter((guide) => guide.path === path)
                  .map((guide) => ({ href: guide.path, title: guide.title, text: guide.summary })),
              ),
            ]}
          />
        ))}
      </div>
    </ContentPage>
  );
};
