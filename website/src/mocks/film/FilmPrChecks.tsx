import { CircleCheck, CircleX } from '../generated/icons';
import { FilmAgentChain } from './FilmAgentChain';

const CHECKS = ['lint', 'build', 'types'];

const STEPS = [
  { text: 'Read the failing test log', beat: 'd1' },
  { text: 'Return pending when the ledger has no entry', beat: 'd2' },
  { text: 'Pushed 7c1e0b4, tests pass', beat: 'd3' },
];

export const FilmPrChecks = () => (
  <div className="fmChecks">
    <div className="fmCheckList">
      {CHECKS.map((name) => (
        <span key={name} className="fmCheckRow">
          <CircleCheck size={15} className="fmOk" />
          {name}
        </span>
      ))}
      <span className="fmCheckRow fmCheckFlip">
        <span className="fmCheckIcon">
          <CircleX size={15} className="fmBad" />
          <CircleCheck size={15} className="fmOk" />
        </span>
        unit tests
        <span className="fmCheckNote">
          <span className="fmCheckFail">test_refund_pending failed</span>
          <span className="fmCheckPass">passed</span>
        </span>
      </span>
    </div>
    <FilmAgentChain
      kind="debugger"
      model={{ provider: 'codex', name: 'GPT-6.1 Sol' }}
      effort="high"
      steps={STEPS}
      start="fp"
    />
  </div>
);
