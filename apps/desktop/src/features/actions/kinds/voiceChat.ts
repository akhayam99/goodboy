import type { WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import type { ObjectKindDefinition, VoiceChatActionTarget } from '../types';
import { voiceChatRun } from './voiceChatRun';

export type VoiceChatFacts = {
  readonly workspaceId: WorkspaceId | null;
  readonly hasTopic: boolean;
};

export const VOICE_CHAT_KIND: ObjectKindDefinition<VoiceChatActionTarget, VoiceChatFacts> = {
  noun: 'chat',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'voice.newTopic',
      label: 'New topic',
      icon: CONCEPT_ICONS.addComment,
      group: 'act',
      pendingLabel: () => 'Starting a new topic',
      when: ({ facts }) => facts.workspaceId !== null && facts.hasTopic,
      run: async ({ facts, env }) => {
        const { workspaceId } = facts;
        if (workspaceId === null) {
          return 'unchanged';
        }
        await voiceChatRun({
          env,
          workspaceId,
          failureTitle: "Couldn't start a new topic",
          task: () => env.getState().startVoiceTopic({ workspaceId }),
        });
        return 'done';
      },
    },
    {
      id: 'voice.clear',
      label: NAMES.clearConversation,
      icon: CONCEPT_ICONS.delete,
      group: 'danger',
      pendingLabel: () => 'Clearing the conversation',
      when: ({ facts }) => facts.workspaceId !== null,
      confirm: () => ({
        title: NAMES.clearConversation,
        description: 'Deletes every phrase of this workspace.',
        confirmLabel: NAMES.clearConversation,
        role: 'danger',
      }),
      run: async ({ facts, env }) => {
        const { workspaceId } = facts;
        if (workspaceId === null) {
          return 'unchanged';
        }
        await voiceChatRun({
          env,
          workspaceId,
          failureTitle: "Couldn't clear the conversation",
          task: () => env.getState().clearVoiceTurns({ workspaceId }),
        });
        return 'done';
      },
    },
  ],
};
