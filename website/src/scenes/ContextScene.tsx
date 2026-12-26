import { RoleGlyph } from './RoleGlyph';
import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const DECISIONS = [
  'Use the event id, not the delivery id',
  'Keep the old table for one week',
  'The banner shows after three failures',
];

export const ContextScene = () => (
  <Scene label="The goal and three decisions of a task, which the next agent reads before it starts">
    <p className="sceneMeta">Goal</p>
    <p className="sceneTitle">Credit every event once</p>
    <ol className="planList">
      {DECISIONS.map((decision, index) => (
        <li key={decision} data-step="" style={stepStyle({ n: index + 1 })}>
          <span className="planNumber">{index + 1}</span>
          <span>{decision}</span>
        </li>
      ))}
    </ol>
    <p className="contextReader" data-step="" style={stepStyle({ n: 5 })}>
      <RoleGlyph name="reviewer" />
      The Reviewer read these before it started
    </p>
  </Scene>
);
