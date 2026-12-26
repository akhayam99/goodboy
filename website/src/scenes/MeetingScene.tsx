import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

export const MeetingScene = () => (
  <Scene label="The report of a 41 minute call, with one decision and two actions">
    <p className="sceneTitle">Northwind sync</p>
    <p className="sceneMeta">41 min, with transcript</p>
    <dl className="meetingList">
      <div data-step="" style={stepStyle({ n: 1 })}>
        <dt>Decision</dt>
        <dd>Ship the rollout on Thursday morning</dd>
      </div>
      <div data-step="" style={stepStyle({ n: 2 })}>
        <dt>Action</dt>
        <dd>Confirm the ledger-core numbers</dd>
      </div>
      <div data-step="" style={stepStyle({ n: 3 })}>
        <dt>Action</dt>
        <dd>Post the rollback steps</dd>
      </div>
    </dl>
  </Scene>
);
