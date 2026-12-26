import './Problem.css';
import type { CSSProperties } from 'react';

type WordStyle = CSSProperties & {
  readonly '--w': number;
};

type WordParams = {
  readonly position: number;
};

const STORY =
  'You explain the task to one coding agent. Then you explain it again to the next one, and again when the first reaches its limit. Goodboy keeps the goal, the decisions and the progress with the task, so every agent starts where the last one stopped.';

const WORDS = STORY.split(' ');

const wordStyle = ({ position }: WordParams): WordStyle => ({ '--w': position / WORDS.length });

export const Problem = () => (
  <section className="sec problem" id="why" aria-labelledby="why-title">
    <div className="shell problemShell">
      <h2 id="why-title" className="problemTitle">
        Stop re-explaining yourself
      </h2>
      <p className="problemText">
        {WORDS.map((word, position) => (
          <span key={`${position}-${word}`} style={wordStyle({ position })}>
            {word}{' '}
          </span>
        ))}
      </p>
    </div>
  </section>
);
