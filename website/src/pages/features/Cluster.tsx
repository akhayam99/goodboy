import './Cluster.css';
import { Shot } from '../../components/Shot';
import { SITE } from '../../lib/site';
import type { ShotId } from '../../pictures/SHOTS';
import { splitLead } from '../content/splitLead';

export type FeatureItem = {
  readonly title: string;
  readonly text: string;
  readonly group: string;
  readonly main?: true;
  readonly also?: string;
  readonly shown?: true;
};

export type FeatureGuide = {
  readonly area: string;
  readonly label: string;
};

export type FeatureCluster = {
  readonly id: string;
  readonly title: string;
  readonly lead: string;
  readonly groups: readonly string[];
  readonly shot: ShotId;
  readonly guides: readonly FeatureGuide[];
  readonly items: readonly FeatureItem[];
};

type Props = {
  readonly cluster: FeatureCluster;
};

export const Cluster = ({ cluster }: Props) => {
  const headingId = `${cluster.id}-title`;
  const lead = splitLead({ text: cluster.lead });
  const mains = cluster.items.filter((item) => item.main === true);
  const also = cluster.items.flatMap((item) =>
    item.also === undefined || item.shown !== true ? [] : [item.also],
  );

  return (
    <section id={cluster.id} className="ftCluster" aria-labelledby={headingId}>
      <div className="shell">
        <div className="ftTop">
          <header className="ftHead">
            <h2 id={headingId} className="chapterName" data-reveal="">
              {cluster.title}
            </h2>
            <p className="lead" data-reveal="">
              {lead.lead}
            </p>
            {lead.more === '' ? null : (
              <p className="ftMore" data-reveal="">
                {lead.more}
              </p>
            )}
          </header>
          <div className="ftShot" data-reveal="">
            <Shot id={cluster.shot} sizes="(min-width: 1280px) 720px, 92vw" />
          </div>
        </div>
        <ul className="ftItems" data-count={mains.length}>
          {mains.map((item) => (
            <li key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </li>
          ))}
        </ul>
        <div className="ftFoot">
          {also.length === 0 ? null : <p className="ftAlso">Also: {also.join(', ')}</p>}
          <p className="ftGuide">
            <span>In the guide:</span>
            {cluster.guides.map((guide) => (
              <a key={guide.area} className="refLink" href={SITE.doc(guide.area)}>
                {guide.label}
              </a>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
};
