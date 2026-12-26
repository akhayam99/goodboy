import type { GithubDoor } from '../../shared/components/githubDoorContext';
import { GithubConnect } from './tools/GithubConnect';

export const githubDoor: GithubDoor = ({ repo, onDone, onClose }) => (
  <GithubConnect
    key={repo ?? ''}
    workspaceId={null}
    repo={repo}
    right={null}
    why={null}
    hasHead
    isFlat={false}
    shouldTakeFocus
    shouldAskAtOnce
    onDone={onDone}
    onClose={onClose}
  />
);
