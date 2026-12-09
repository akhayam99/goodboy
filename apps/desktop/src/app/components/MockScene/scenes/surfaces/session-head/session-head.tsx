import type { ComponentType } from 'react';
import { BoardShellScene } from '../../BoardShellScene';
import { RunPageScene } from '../run-page/RunPageScene';
import { FoldedHeadScene } from './FoldedHeadScene';
import { leadHeadFactsOf } from './leadHeadFactsOf';
import { sessionHeadSeed } from './sessionHeadSeed';

const OVERVIEW = sessionHeadSeed({ lens: null });
const OVERVIEW_LIGHT = sessionHeadSeed({ lens: null, theme: 'light' });
const RUNS = sessionHeadSeed({ lens: 'workflows' });
const ARTIFACTS = sessionHeadSeed({ lens: 'plans' });
const CONTEXT = sessionHeadSeed({ lens: 'context' });
const BRANCH = sessionHeadSeed({ lens: null, isBranch: true });
const BRANCH_LIGHT = sessionHeadSeed({ lens: null, isBranch: true, theme: 'light' });

export const SESSION_HEAD_SCENES = {
  'session-head-overview': () => <BoardShellScene afterSeed={OVERVIEW} isSessionOpen />,
  'session-head-overview-light': () => <BoardShellScene afterSeed={OVERVIEW_LIGHT} isSessionOpen />,
  'session-head-runs': () => <BoardShellScene afterSeed={RUNS} isSessionOpen />,
  'session-head-artifacts': () => <BoardShellScene afterSeed={ARTIFACTS} isSessionOpen />,
  'session-head-context': () => <BoardShellScene afterSeed={CONTEXT} isSessionOpen />,
  'session-head-branch': () => <BoardShellScene afterSeed={BRANCH} isSessionOpen />,
  'session-head-branch-light': () => <BoardShellScene afterSeed={BRANCH_LIGHT} isSessionOpen />,
  'session-head-folded-lead': () => (
    <FoldedHeadScene>
      <RunPageScene state="working" theme="dark" isLead />
    </FoldedHeadScene>
  ),
  'session-head-folded-lead-light': () => (
    <FoldedHeadScene>
      <RunPageScene state="working" theme="light" isLead />
    </FoldedHeadScene>
  ),
  'session-head-lead-meta': () => (
    <RunPageScene state="working" theme="dark" isLead extend={leadHeadFactsOf} />
  ),
  'session-head-lead-meta-light': () => (
    <RunPageScene state="working" theme="light" isLead extend={leadHeadFactsOf} />
  ),
  'session-head-folded-branch': () => (
    <FoldedHeadScene>
      <BoardShellScene afterSeed={BRANCH} isSessionOpen />
    </FoldedHeadScene>
  ),
  'session-head-folded-branch-light': () => (
    <FoldedHeadScene>
      <BoardShellScene afterSeed={BRANCH_LIGHT} isSessionOpen />
    </FoldedHeadScene>
  ),
  'session-head-folded-overview': () => (
    <FoldedHeadScene>
      <BoardShellScene afterSeed={OVERVIEW} isSessionOpen />
    </FoldedHeadScene>
  ),
  'session-head-folded-overview-light': () => (
    <FoldedHeadScene>
      <BoardShellScene afterSeed={OVERVIEW_LIGHT} isSessionOpen />
    </FoldedHeadScene>
  ),
} satisfies Readonly<Record<string, ComponentType>>;
