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
    <section className="levels" id="levels" aria-labelledby="levels-title">
      <div className="shell levelsShell">
        <SectionHead
          headingId="levels-title"
          title="You decide how much your agents ask you"
          rest="and you can change it for every task"
          lead="Pick one of five levels, and set a spending limit if you want one. If the work gets that far, it pauses and asks you."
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
