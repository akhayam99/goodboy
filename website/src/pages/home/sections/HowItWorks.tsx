import './HowItWorks.css';
import { usePlayThrough } from '../../../hooks/usePlayThrough';
import { SITE } from '../../../lib/site';
import { RUN_STEPS } from './RUN_STEPS';
import { RunDiagram } from './RunDiagram';
import { SectionHead } from './SectionHead';

const HOLD_MS = 2600;
const PLAY_FROM_PX = 760;

export const HowItWorks = () => {
  const { ref, index, choose, hold, release } = usePlayThrough<HTMLDivElement>({
    count: RUN_STEPS.length,
    holdMs: HOLD_MS,
    fromPx: PLAY_FROM_PX,
  });

  return (
    <section className="how" id="tour" aria-labelledby="how-title">
      <div className="shell howShell">
        <SectionHead
          headingId="how-title"
          title="You talk to the Lead"
          rest="and Goodboy runs the agents that do the work"
          lead="The Lead reads your code and plans the task with you. Goodboy starts one agent for each job."
          href={`${SITE.features}#workflows`}
          about="how a run works"
          guide={{ label: 'What a coding agent orchestrator does', href: SITE.guides.orchestrator }}
        />
        <div ref={ref} className="howStage" onMouseEnter={hold} onMouseLeave={release}>
          <ol className="howSteps">
            {RUN_STEPS.map((step, position) => (
              <li key={step.id} data-passed={position <= index ? '' : undefined}>
                <button
                  type="button"
                  className="howStep"
                  aria-pressed={position === index}
                  onClick={() => choose({ position })}
                >
                  <span className="howStepNumber" aria-hidden="true">
                    {position + 1}
                  </span>
                  <span className="howStepTitle">{step.title}</span>
                  <span className="howStepText">{step.text}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="howPicture">
            <RunDiagram index={index} />
          </div>
        </div>
        <p className="howNote" data-reveal="">
          Steps 2 to 5 repeat until the work is done. If a provider reaches its limit halfway, the
          next one in your order takes over the job.
        </p>
      </div>
    </section>
  );
};
