import { RUN_STEPS } from './RUN_STEPS';
import { RunCard } from './RunCard';
import type { RunNode } from './RunStep';

type Props = {
  readonly index: number;
};

const CHECK_STEP = 2;
const WORK_STEP = 3;
const LAST_STEP = 5;

type NodeParams = {
  readonly node: RunNode;
};

const CHECKS = [
  'Is this step allowed?',
  'Which model fits?',
  'Is there money left?',
  'What did the agent change?',
];

const ARROWS = [
  { id: 'run-arrow', className: 'runArrow' },
  { id: 'run-arrow-on', className: 'runArrow runArrowOn' },
];

const AGENTS = [
  { title: 'Scout', line: 'finds the cause', tag: 'reads', y: 192 },
  { title: 'Implementer', line: 'changes the code', tag: 'writes', y: 262 },
  { title: 'Tester', line: 'runs your tests', tag: 'writes', y: 332 },
];

export const RunDiagram = ({ index }: Props) => {
  const active = RUN_STEPS[index] ?? RUN_STEPS[0];
  const isActive = ({ node }: NodeParams) => active?.nodes.includes(node) === true;

  return (
    <svg className="runDiagram" viewBox="0 0 720 428" aria-hidden="true" focusable="false">
      <defs>
        {ARROWS.map((arrow) => (
          <marker
            key={arrow.id}
            id={arrow.id}
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path className={arrow.className} d="M1.5 1.5L8.5 5L1.5 8.5" />
          </marker>
        ))}
      </defs>
      <RunCard
        x={0.5}
        y={0.5}
        width={150}
        height={108}
        title="You"
        lines={['Give the goal', 'Answer questions', 'Approve the plan']}
        isActive={isActive({ node: 'you' })}
      />
      <RunCard
        x={210}
        y={0.5}
        width={240}
        height={108}
        title="The Lead"
        lines={['Reads your code and the goal', 'Decides one step at a time', 'Asks for an agent']}
        isActive={isActive({ node: 'lead' })}
      />
      <g className="runCard" data-active={isActive({ node: 'goodboy' }) ? '' : undefined}>
        <rect x="210" y="192" width="240" height="202" rx="12" />
        <rect className="runLogoTile" x="226" y="208" width="30" height="30" rx="8" />
        <image
          className="runLogo"
          href="/home/logo-hub.svg"
          x="226"
          y="208"
          width="30"
          height="30"
        />
        <text className="runCardTitle" x="268" y="229">
          Goodboy
        </text>
        {CHECKS.map((check, position) => (
          <g
            key={check}
            className="runCheckRow"
            data-ticking={index === CHECK_STEP ? '' : undefined}
          >
            <path className="runCheck" d={`M227 ${264 + position * 28}l3.6 3.6l6.6-7.4`} />
            <text className="runCardLine" x="248" y={269 + position * 28}>
              {check}
            </text>
          </g>
        ))}
        <text className="runCardNote" x="226" y="380">
          These checks are code, not a prompt
        </text>
      </g>
      {AGENTS.map((agent) => (
        <RunCard
          key={agent.title}
          x={516}
          y={agent.y}
          width={203.5}
          height={62}
          title={agent.title}
          lines={[agent.line]}
          tag={index === WORK_STEP ? 'working' : agent.tag}
          isActive={isActive({ node: 'agents' })}
        />
      ))}
      <text className="runCardNote" x="618" y="418" textAnchor="middle">
        and seven more agents
      </text>
      <RunCard
        x={0.5}
        y={292}
        width={150}
        height={66}
        title="Your branch"
        lines={[index === LAST_STEP ? 'online' : 'on your computer']}
        isActive={isActive({ node: 'branch' })}
      />
      {active === undefined ? null : (
        <circle
          key={active.id}
          className="runPulse"
          r="4"
          style={{ offsetPath: `path('${active.path}')` }}
        />
      )}
      {RUN_STEPS.map((step, position) => (
        <g key={step.id} className="runEdge" data-active={position === index ? '' : undefined}>
          <path
            className="runLine"
            d={step.path}
            markerEnd={position === index ? 'url(#run-arrow-on)' : 'url(#run-arrow)'}
          />
          <circle cx={step.mark.x} cy={step.mark.y} r="10" />
          <text x={step.mark.x} y={step.mark.y + 4} textAnchor="middle">
            {position + 1}
          </text>
        </g>
      ))}
    </svg>
  );
};
