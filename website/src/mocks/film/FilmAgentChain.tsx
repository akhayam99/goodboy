import { Check } from '../generated/icons';
import { KindGlyph } from '../kit/KindGlyph';
import { AGENT_KIND_PALETTE, type AgentKind } from '../kit/spec';
import type { FilmEffort } from './FilmEffort';
import type { FilmModelName } from './FilmModelName';
import type { FilmStep } from './FilmStep';
import type { FilmVars } from './FilmVars';
import { FilmTag } from './FilmTag';

type Props = {
  readonly kind: AgentKind;
  readonly model: FilmModelName;
  readonly effort: FilmEffort;
  readonly steps: readonly FilmStep[];
  readonly start: string;
};

export const FilmAgentChain = ({ kind, model, effort, steps, start }: Props) => {
  const last = steps[steps.length - 1]?.beat ?? start;
  const style: FilmVars = { '--run': `var(--${start})`, '--end': `var(--${last})` };
  return (
    <div className="fmChain" style={style}>
      <span className="fmChainHead">
        <KindGlyph kind={kind} className="fmChainGlyph" />
        <span className="fmChainRole">{AGENT_KIND_PALETTE[kind].label}</span>
        <FilmTag model={model} effort={effort} />
        <svg className="fmChainSpin" viewBox="0 0 14 14" aria-hidden="true">
          <circle cx="7" cy="7" r="5.5" pathLength={1} />
        </svg>
      </span>
      <ol className="fmChainSteps">
        {steps.map((step) => {
          const stepStyle: FilmVars = { '--on': `var(--${step.beat})` };
          return (
            <li key={step.text} style={stepStyle}>
              <span className="fmChainTick">
                <Check size={10} />
              </span>
              {step.text}
            </li>
          );
        })}
      </ol>
    </div>
  );
};
