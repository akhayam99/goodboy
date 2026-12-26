import { BrandMark, type BrandId } from '../components/BrandIcons';
import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const TASKS: readonly { readonly brand: BrandId; readonly code: string; readonly title: string }[] =
  [
    { brand: 'linear', code: 'HBL-412', title: 'Webhooks credit twice' },
    { brand: 'sentry', code: '7K1', title: 'DuplicateChargeError in postCredit' },
    { brand: 'github', code: '#187', title: 'The sessions table loads every row' },
    { brand: 'jira', code: 'FIN-91', title: 'Reconcile the settlement export' },
    { brand: 'slack', code: 'payments', title: 'Anyone else seeing webhook retries?' },
  ];

export const TasksScene = () => (
  <Scene label="Issues from Linear, Sentry, GitHub, Jira and Slack in one list, with a Start button on the first">
    <p className="sceneTitle">Tasks</p>
    <ul className="sceneRows">
      {TASKS.map((task, index) => (
        <li
          key={task.code}
          className="taskRow"
          data-step=""
          data-on={index === 0 ? '' : undefined}
          style={stepStyle({ n: index })}
        >
          <BrandMark brand={task.brand} size={16} className={`mark mark-${task.brand}`} />
          <span className="taskCode">{task.code}</span>
          <span className="taskTitle">{task.title}</span>
          {index === 0 ? <span className="sceneButton">Start</span> : null}
        </li>
      ))}
    </ul>
  </Scene>
);
