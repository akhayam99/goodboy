import './Day.css';
import { ArrowIcon } from '../../../components/ArrowIcon';
import { Landscape } from '../../../components/Landscape';
import { Shot } from '../../../components/Shot';
import { SITE } from '../../../lib/site';
import type { DayTime } from '../../../pictures/DayTime';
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
  readonly time: DayTime;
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
    time: 'noon',
  },
  {
    id: 'voice',
    title: 'Voice control',
    text: 'Tell Fido what you want done. It asks before it merges or deletes.',
    cluster: 'running',
    shot: 'voice',
    time: 'dusk',
  },
  {
    id: 'meetings',
    title: 'Calendar and meetings',
    text: 'Each call keeps its transcript, with the report you ask for.',
    cluster: 'running',
    shot: 'meeting',
    time: 'gold',
    isPhoneSize: true,
  },
  {
    id: 'browser',
    title: 'Browser',
    text: 'Lend a tab to an agent, and it tries your app the way a customer would.',
    cluster: 'agents',
    isWide: true,
    shot: 'browser',
    time: 'morn',
  },
];

export const Day = () => (
  <section className="day" id="app" aria-labelledby="app-title">
    <div className="shell">
      <div className="storyHead">
        <SectionHead
          headingId="app-title"
          title="Board, voice and calendar"
          rest="next to your agents"
        />
      </div>
      <div className="tiles">
        {TILES.map((tile) => (
          <article
            key={tile.id}
            id={tile.id}
            className="tile scape"
            data-shot={tile.shot}
            data-wide={tile.isWide === true ? '' : undefined}
          >
            <Landscape time={tile.time} />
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
