import type { Agent, IsoDateTime, ProviderId } from '@goodboy/types';
import { AUTO_ROOT_ID } from '../u24/autoSceneSeed';
import { STORY_CAST, type StoryPart } from './storyCast';
import { storyModelOf } from './storyModelOf';
import { storyMountIdOf } from './storyMountIdOf';
import { STORY_SESSION_ID } from './storySessionId';

type Params = {
  readonly part: StoryPart;
  readonly provider: ProviderId;
  readonly status: Agent['status'];
  readonly at: IsoDateTime;
};

export const storyAgentOf = ({ part, provider, status, at }: Params): Agent => {
  const member = STORY_CAST[part];
  return {
    id: member.id,
    sessionId: STORY_SESSION_ID,
    ordinal: Object.keys(STORY_CAST).indexOf(part) + 1,
    name: member.name,
    kind: member.role,
    status,
    startedAt: at,
    lastViewedAt: at,
    parentAgentId: AUTO_ROOT_ID,
    mountId: storyMountIdOf({ name: member.mount }),
    providerOverride: provider,
    modelOverride: storyModelOf({ provider, tier: member.tier }),
  };
};
