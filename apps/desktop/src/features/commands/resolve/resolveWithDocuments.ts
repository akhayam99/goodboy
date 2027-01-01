import type { ResolveArgs } from '../resolveArgs';
import { withinLimit } from '../answers/withinLimit';
import { resolveSpokenArgs } from './resolveSpokenArgs';
import { useAppStore } from '../../../store';

export const resolveWithDocuments: ResolveArgs = async ({ schema, state, ...rest }) => {
  const isDocumentNamed = Object.values(schema).some((spec) => spec.kind === 'artifact');
  if (!isDocumentNamed) {
    return resolveSpokenArgs({ ...rest, schema, state });
  }
  await withinLimit({ read: Promise.allSettled([state.loadDocumentsOfSessions()]) });
  return resolveSpokenArgs({ ...rest, schema, state: useAppStore.getState() });
};
