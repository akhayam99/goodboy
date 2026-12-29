import type { WorkspaceId } from '@goodboy/types';
import { STORAGE_PREFIXES } from '../../../shared/lib/storage-keys';
import { storageKeyOf } from '../../../shared/lib/storageKeyOf';
import { storedText } from '../../../shared/lib/storedText';
import { parseJsonOrNull } from '../../../shared/utils/parseJsonOrNull';
import { parseOutsideTexts } from '../../runtime/outsideText/parseOutsideTexts';
import type { SessionDraft } from './state';

type TextField = 'workflowGoal' | 'heldGoal' | 'agentPrompt' | 'autoGoal';

type SessionDraftText = Pick<SessionDraft, TextField | 'outsideTexts'>;

type WorkspaceParams = Readonly<{
  workspaceId: WorkspaceId;
}>;

type FieldKeyParams = WorkspaceParams &
  Readonly<{
    field: TextField | 'outsideTexts';
  }>;

type WriteParams = WorkspaceParams &
  Readonly<{
    text: SessionDraftText;
  }>;

const FIELDS: ReadonlyArray<TextField> = ['workflowGoal', 'heldGoal', 'agentPrompt', 'autoGoal'];

const fieldKeyOf = ({ workspaceId, field }: FieldKeyParams): string =>
  storageKeyOf({ prefix: STORAGE_PREFIXES.sessionDraft, id: `${workspaceId}:${field}` });

const readOutsideTexts = ({ workspaceId }: WorkspaceParams): SessionDraft['outsideTexts'] => {
  const raw = storedText.read({ key: fieldKeyOf({ workspaceId, field: 'outsideTexts' }) });
  return raw === '' ? [] : parseOutsideTexts({ value: parseJsonOrNull({ raw }) });
};

export const storedSessionDraftText = {
  read: ({ workspaceId }: WorkspaceParams): SessionDraftText | null => {
    const text: SessionDraftText = {
      workflowGoal: storedText.read({ key: fieldKeyOf({ workspaceId, field: 'workflowGoal' }) }),
      heldGoal: storedText.read({ key: fieldKeyOf({ workspaceId, field: 'heldGoal' }) }),
      agentPrompt: storedText.read({ key: fieldKeyOf({ workspaceId, field: 'agentPrompt' }) }),
      autoGoal: storedText.read({ key: fieldKeyOf({ workspaceId, field: 'autoGoal' }) }),
      outsideTexts: readOutsideTexts({ workspaceId }),
    };
    return FIELDS.every((field) => text[field].trim() === '') ? null : text;
  },
  write: ({ workspaceId, text }: WriteParams): void => {
    for (const field of FIELDS) {
      storedText.write({ key: fieldKeyOf({ workspaceId, field }), text: text[field] });
    }
    storedText.write({
      key: fieldKeyOf({ workspaceId, field: 'outsideTexts' }),
      text: text.outsideTexts.length === 0 ? '' : JSON.stringify(text.outsideTexts),
    });
  },
  forget: ({ workspaceId }: WorkspaceParams): void => {
    for (const field of FIELDS) {
      storedText.write({ key: fieldKeyOf({ workspaceId, field }), text: '' });
    }
    storedText.write({ key: fieldKeyOf({ workspaceId, field: 'outsideTexts' }), text: '' });
  },
};
