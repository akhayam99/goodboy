import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const REPOS = [
  { name: 'payments-api', branch: 'hl/credit-once', state: '#318 ready to merge', tone: 'done' },
  { name: 'notify-relay', branch: 'hl/retry-state', state: '#57 checks run', tone: 'runs' },
  { name: 'ledger-core', branch: 'main', state: 'Read only', tone: 'none' },
] as const;

export const ReposScene = () => (
  <Scene label="One session across three repositories, each with its own branch and pull request">
    <p className="sceneTitle">Credit every event once</p>
    <ul className="sceneRows">
      {REPOS.map((repo, index) => (
        <li key={repo.name} className="repoRow" data-step="" style={stepStyle({ n: index + 1 })}>
          <span>{repo.name}</span>
          <code>{repo.branch}</code>
          <span className="boardNote" data-tone={repo.tone}>
            {repo.state}
          </span>
        </li>
      ))}
    </ul>
  </Scene>
);
