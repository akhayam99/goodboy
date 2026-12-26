// @vitest-environment node
import type { Project } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import { describe, expect, it } from 'vitest';
import { hostEventOf } from '../rules/hostEventOf';
import { mailMessageOf } from '../view/testing/mailMessageOf';
import { trustedHostMailsOf } from './trustedHostMailsOf';

const HEADERS = {
  'x-gitlab-project-path': 'harborline/notify-relay',
  'x-gitlab-mergerequest-iid': '7',
};

const PROJECTS: ReadonlyArray<Project> = [
  aProject({ remoteUrl: 'git@git.harborline.example:harborline/notify-relay.git' }),
];

const eventFrom = (from: string) => {
  const [message] = trustedHostMailsOf({
    messages: [mailMessageOf({ from, headers: HEADERS })],
    projects: PROJECTS,
  });
  return message === undefined ? null : hostEventOf({ mail: message });
};

describe('trustedHostMailsOf', () => {
  it.each(['gitlab@gitlab.com', 'gitlab@git.harborline.example'])(
    'counts the GitLab headers of %s',
    (from) => {
      expect(eventFrom(from)?.item).toBe('gitlab:harborline/notify-relay!7');
    },
  );

  it.each(['gitlab@unknown.example', 'gitlab@gitlab.com.unknown.example'])(
    'drops the GitLab headers of %s',
    (from) => {
      expect(eventFrom(from)).toBeNull();
    },
  );
});
