import './Levels.css';
import { useState, type CSSProperties } from 'react';
import { SITE } from '../../../lib/site';
import type { LevelAnswer } from './Level';
import { LEVEL_MOMENTS, RUN_LEVELS } from './RUN_LEVELS';
import { SectionHead } from './SectionHead';

type PickStyle = CSSProperties & {
  readonly '--pick': number;
};

const FIRST_LEVEL = 2;
const PANEL_ID = 'level-panel';

const ANSWER_LABELS = {
  ask: 'Asks you',
  unsure: 'Asks you if unsure',
  go: 'Goes on',
  you: 'Always yours',
} as const satisfies Record<LevelAnswer, string>;

export const Levels = () => {
  const [index, setIndex] = useState(FIRST_LEVEL);
  const level = RUN_LEVELS[index];
  const pickStyle: PickStyle = { '--pick': index };

  return (
    <section className="levels" id="levels" data-layout="imageStart" aria-labelledby="levels-title">
      <div className="shell levelsShell">
        <SectionHead
          headingId="levels-title"
          title="Decide how often agents ask you"
          lead="Pick one of five levels for each task, and set a spending limit if you want one."
          href={`${SITE.features}#workflows`}
          about="levels and limits"
        />
        <div className="levelsBoard" data-reveal="">
          <div
            className="levelsPick"
            role="tablist"
            style={pickStyle}
            aria-label="How much Goodboy asks you"
          >
            {RUN_LEVELS.map((entry, position) => (
              <button
                key={entry.name}
                type="button"
                role="tab"
                className="levelsOption"
                aria-selected={position === index}
                aria-controls={PANEL_ID}
                onClick={() => setIndex(position)}
              >
                <span className="levelsNumber">{position + 1}</span>
                <span className="levelsName">{entry.name}</span>
              </button>
            ))}
          </div>
          {level === undefined ? null : (
            <div className="levelsPanel" id={PANEL_ID} role="tabpanel" aria-label={level.name}>
              <b className="levelsPicked" aria-hidden="true">
                {level.name}
              </b>
              <p className="levelsText" key={level.name}>
                {level.text}
              </p>
              <dl className="levelsRows">
                {LEVEL_MOMENTS.map((moment, position) => {
                  const answer = level.answers[position] ?? 'ask';
                  return (
                    <div key={moment} className="levelsRow" data-answer={answer}>
                      <dt>{moment}</dt>
                      <dd key={answer}>{ANSWER_LABELS[answer]}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
