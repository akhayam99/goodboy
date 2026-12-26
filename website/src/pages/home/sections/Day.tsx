import './Day.css';
import type { ReactNode } from 'react';
import { ArrowIcon } from '../../../components/ArrowIcon';
import { SITE } from '../../../lib/site';
import { BoardScene } from '../../../scenes/BoardScene';
import { BrowserScene } from '../../../scenes/BrowserScene';
import { MeetingScene } from '../../../scenes/MeetingScene';
import { ReposScene } from '../../../scenes/ReposScene';
import { VoiceScene } from '../../../scenes/VoiceScene';
import { MORE_ITEMS } from './MORE_ITEMS';
import { SectionHead } from './SectionHead';

type Tile = {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly cluster: string;
  readonly isWide?: boolean;
  readonly scene: () => ReactNode;
};

const TILES: readonly Tile[] = [
  {
    id: 'board',
    title: 'Board',
    text: 'See every task by stage, and find the ones that wait for you.',
    cluster: 'running',
    isWide: true,
    scene: BoardScene,
  },
  {
    id: 'voice',
    title: 'Voice control',
    text: 'Say what you want done. Goodboy asks before it merges or deletes.',
    cluster: 'running',
    scene: VoiceScene,
  },
  {
    id: 'browser',
    title: 'Browser',
    text: 'Lend a tab to an agent that has to try your app.',
    cluster: 'agents',
    scene: BrowserScene,
  },
  {
    id: 'meetings',
    title: 'Calendar and meetings',
    text: 'Each call keeps its transcript, with the report you ask for.',
    cluster: 'running',
    scene: MeetingScene,
  },
  {
    id: 'workspace',
    title: 'Several repositories',
    text: 'One session works across them, with a pull request for each.',
    cluster: 'context',
    scene: ReposScene,
  },
];

export const Day = () => (
  <section className="sec day" id="app" aria-labelledby="app-title">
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
            <div className="cell">{tile.scene()}</div>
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
