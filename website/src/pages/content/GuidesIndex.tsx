import { SITE } from '../../lib/site';
import type { Crumb } from '../../lib/Crumb';
import { ContentPage } from './ContentPage';
import type { Guide } from './Guide';
import { GuideLinkList } from './GuideLinkList';

type Props = {
  readonly crumbs: readonly Crumb[];
  readonly guides: readonly Guide[];
};

export const GuidesIndex = ({ crumbs, guides }: Props) => (
  <ContentPage
    crumbs={crumbs}
    title="Guides to running AI coding agents"
    lead="Each guide answers one question you hit when coding agents do real work: running several at once, keeping them apart, passing context, reviewing what they ship and keeping the bill down."
    links={
      <a className="refLink" href={SITE.ade}>
        What an agentic development environment is
      </a>
    }
  >
    <div className="prose">
      <GuideLinkList guides={guides} />
    </div>
  </ContentPage>
);
