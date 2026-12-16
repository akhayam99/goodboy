import { recordSessionId } from '../../../inbox/recordSessionId';
import type { AppStore } from '../../../../store/store';
import { trackerItemsOf } from '../../answers/trackerItemsOf';
import { trackerPrValueOf } from '../../answers/trackerPrValueOf';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';
import { sessionPullRequestsOf } from '../sessionPullRequestsOf';
import { shortRepoOf } from '../shortRepoOf';

type Params = {
  readonly state: AppStore;
};

export const pullRequestEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const found = new Map<string, IndexEntry>();
  for (const session of state.sessions) {
    if (session.deletedAt != null) {
      continue;
    }
    const projectId = session.activeProjectId ?? state.sessionActiveProject[session.id] ?? null;
    for (const pr of sessionPullRequestsOf({ state, sessionId: session.id })) {
      const key = `${pr.repo}#${pr.number}`;
      if (found.has(key)) {
        continue;
      }
      found.set(key, {
        value: { repo: pr.repo, number: pr.number },
        label: `${shortRepoOf({ repo: pr.repo })}#${pr.number} ${pr.title}`.trim(),
        secondary: [key, pr.headBranch, session.goal].filter((text) => text.length > 0),
        detail: key,
        sessionId: session.id,
        projectId,
        activityAt: activityOf({ iso: pr.updatedAt }),
      });
    }
  }
  for (const { record } of trackerItemsOf({ state })) {
    const value = trackerPrValueOf({ record });
    const key = value === null ? '' : `${value.repo}#${value.number}`;
    if (value === null || found.has(key)) {
      continue;
    }
    found.set(key, {
      value,
      label: `${shortRepoOf({ repo: value.repo })}#${value.number} ${record.title}`.trim(),
      secondary: [key, record.context].filter((text) => text.length > 0),
      detail: key,
      sessionId: recordSessionId({ record }),
      projectId: null,
      activityAt: activityOf({ iso: record.updatedAt }),
    });
  }
  return [...found.values()];
};
