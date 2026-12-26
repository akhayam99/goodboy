import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const FOLDERS = [
  { name: 'hl/retire-export', text: 'Merged on Dec 20', size: '2.1 GB' },
  { name: 'hl/bump-lockfile', text: 'Merged on Dec 17', size: '1.8 GB' },
  { name: 'hl/payout-notice', text: 'Closed on Dec 5', size: '3.4 GB' },
];

export const StorageScene = () => (
  <Scene label="Three old worktrees that are safe to remove, 7.3 GB in all">
    <p className="sceneTitle">7.3 GB is safe to remove</p>
    <ul className="sceneRows">
      {FOLDERS.map((folder, index) => (
        <li key={folder.name} className="repoRow" data-step="" style={stepStyle({ n: index })}>
          <code>{folder.name}</code>
          <span className="sceneMeta">{folder.text}</span>
          <span className="storageSize">{folder.size}</span>
        </li>
      ))}
    </ul>
    <p className="sceneActions" data-step="" style={stepStyle({ n: 4 })}>
      <span className="sceneButton">Remove</span>
      <span className="sceneQuiet">You can undo it</span>
    </p>
  </Scene>
);
