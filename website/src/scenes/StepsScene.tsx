import { RoleGlyph, type RoleGlyphName } from './RoleGlyph';
import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const STEPS: readonly {
  readonly role: RoleGlyphName;
  readonly name: string;
  readonly text: string;
}[] = [
  { role: 'scout', name: 'Scout', text: 'Find the cause' },
  { role: 'planner', name: 'Planner', text: 'Write the plan' },
  { role: 'implementer', name: 'Implementer', text: 'Change the code' },
  { role: 'tester', name: 'Tester', text: 'Run the tests' },
  { role: 'reviewer', name: 'Reviewer', text: 'Read the change' },
];

export const StepsScene = () => (
  <Scene label="A saved workflow named Trace and fix, with five steps from Scout to Reviewer">
    <p className="sceneTitle">Trace and fix</p>
    <ol className="stepsList">
      {STEPS.map((step, index) => (
        <li key={step.name} data-step="" style={stepStyle({ n: index })}>
          <span className="stepsIcon">
            <RoleGlyph name={step.role} />
          </span>
          <b>{step.name}</b>
          <span>{step.text}</span>
        </li>
      ))}
    </ol>
  </Scene>
);
