import './Day.css';
import { ArrowIcon } from '../../../components/ArrowIcon';
import { Shot } from '../../../components/Shot';
import { SITE } from '../../../lib/site';
import type { ShotId } from '../../../pictures/SHOTS';
import { MORE_ITEMS } from './MORE_ITEMS';
import { SectionHead } from './SectionHead';

type Tile = {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly cluster: string;
  readonly isWide?: boolean;
  readonly shot: ShotId;
  readonly isPhoneSize?: boolean;
};

const TILES: readonly Tile[] = [
  {
    id: 'board',
    title: 'Board',
    text: 'See every task by stage, and find the ones that wait for you.',
    cluster: 'running',
    isWide: true,
    shot: 'board',
  },
  {
    id: 'voice',
    title: 'Voice control',
    text: 'Say what you want done. Goodboy asks before it merges or deletes.',
    cluster: 'running',
    shot: 'voice',
  },
  {
    id: 'browser',
    title: 'Browser',
    text: 'Lend a tab to an agent that has to try your app.',
    cluster: 'agents',
    shot: 'browser',
  },
  {
    id: 'meetings',
    title: 'Calendar and meetings',
    text: 'Each call keeps its transcript, with the report you ask for.',
    cluster: 'running',
    shot: 'meeting',
    isPhoneSize: true,
  },
  {
    id: 'workspace',
    title: 'Several repositories',
    text: 'One session works across them, with a pull request for each.',
    cluster: 'context',
    shot: 'repos',
  },
];

export const Day = () => (
  <section className="day" id="app" aria-labelledby="app-title">
    <div className="shell">
      <div className="storyHead">
        <SectionHead
          headingId="app-title"
          title="The rest of your day"
          rest="is in the same window"
        />
      </div>
      <div className="tiles">
        {TILES.map((tile) => (
          <article
            key={tile.id}
            id={tile.id}
            className="tile"
            data-shot={tile.shot}
            data-wide={tile.isWide === true ? '' : undefined}
          >
            <div className="tileText">
              <h3>
                <a href={`${SITE.features}#${tile.cluster}`} data-see-more="">
                  {tile.title}
                  <ArrowIcon />
                </a>
              </h3>
              <p>{tile.text}</p>
            </div>
            <div className="tileShot">
              <Shot
                id={tile.shot}
                sizes="(min-width: 1024px) 840px, 92vw"
                isPhoneSize={tile.isPhoneSize}
              />
            </div>
          </article>
        ))}
      </div>
      <ul className="dayMore">
        {MORE_ITEMS.map((item) => (
          <li key={item.title}>
            <a href={item.href}>
              <b>{item.title}</b>
              <span>{item.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
