import type { PullRequestState } from '@goodboy/types';
import type { SessionGithubState } from '../../../../../../store/types';
import { AUTO_SESSION, type AutoSceneData } from '../../u24/autoSceneSeed';
import type { RunSpec } from './runAgentsData';
import {
  runAgentsPatchOf,
  runAgentsQuestionsOf,
  runAgentsSceneOf,
  runAgentsSpansOf,
} from './runAgentsSceneOf';

type RunParams = {
  readonly run: RunSpec;
};

type ExtendParams = {
  readonly scene: AutoSceneData;
};

const requestOf = ({ run }: RunParams): PullRequestState | null =>
  run.request === null
    ? null
    : {
        number: run.request.number,
        title: run.title,
        url: `https://github.com/harborline/payments-api/pull/${run.request.number}`,
        state: run.request.state,
        isDraft: run.request.state === 'draft',
        mergeable: true,
        checks: null,
        baseBranch: 'main',
        headBranch: 'hl/fix-duplicate-credit',
        reviewDecision: null,
        body: '',
        updatedAt: AUTO_SESSION.updatedAt,
      };

const githubOf = ({ run }: RunParams): SessionGithubState => ({
  pr: requestOf({ run }),
  linkedIssues: [],
  fetchedAt: null,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

export const runAgentsPropsOf = ({ run }: RunParams) => ({
  extend: ({ scene }: ExtendParams) => runAgentsSceneOf({ run, scene }),
  openQuestions: runAgentsQuestionsOf({ run }),
  turnSpans: runAgentsSpansOf({ run }),
  patch: {
    ...runAgentsPatchOf({ run }),
    sessionGithub: { [AUTO_SESSION.id]: githubOf({ run }) },
    sessionNextStepOutcomes: { [AUTO_SESSION.id]: [] },
    sessionLiveWork: { [AUTO_SESSION.id]: [] },
    workEvents: { [AUTO_SESSION.id]: [] },
    loadWorkEvents: async () => undefined,
  },
});
