import { brandId, type MeetingId, type ReminderId, type VoiceFocusRef } from '@goodboy/types';
import { useAppStore } from '../../store';
import { branchPlace, sessionPlace } from '../../store/slices/navigation/place';
import { teamThreadPlaceOf } from '../../store/slices/team/teamThreadPlaceOf';
import { openDestination } from '../../shared/navigation/openDestination';
import { openGuideChapter } from '../../shared/navigation/openGuideChapter';
import { indexedRecordOf } from '../inbox/indexedRecordOf';
import { openInboxStudio } from '../inbox/openInboxStudio';
import { openStudioTarget } from '../workspace/studioTarget/openStudioTarget';
import { entriesOf } from '../commands/resolve/entriesOf';
import { OBJECT_ARG_KINDS } from '../commands/resolve/objectArgKinds';
import { valueKeyOf } from '../commands/resolve/valueKeyOf';
import { GUIDE_REF_KIND } from './guide/guideRefKind';
import { PLACE_DESTINATIONS } from './placeDestinations';
import { THREAD_ARG_KIND } from './tools/look/untrusted/threads/threadArgKind';

type Params = {
  readonly ref: VoiceFocusRef;
};

export const openFocusRef = ({ ref }: Params): void => {
  const isChatItself = ref.kind === 'place' && ref.id === 'voice';
  if (!isChatItself && useAppStore.getState().maximizedDock === 'assistant') {
    useAppStore.getState().restoreDock();
  }
  if (ref.kind === 'place') {
    const destination = PLACE_DESTINATIONS.find((candidate) => candidate === ref.id);
    if (destination !== undefined) {
      openDestination({ id: destination });
    }
    return;
  }
  if (ref.kind === GUIDE_REF_KIND) {
    openGuideChapter({ id: ref.id });
    return;
  }
  if (ref.kind === THREAD_ARG_KIND) {
    const place = teamThreadPlaceOf({ key: ref.id });
    if (place !== null) {
      const { workspaceId, ...thread } = place;
      void openStudioTarget({
        get: useAppStore.getState,
        target: { workspaceId, studio: { kind: 'team', thread } },
      });
    }
    return;
  }
  const kind = OBJECT_ARG_KINDS.find((candidate) => candidate === ref.kind);
  const state = useAppStore.getState();
  if (kind === undefined) {
    return;
  }
  if (kind === 'reminder') {
    state.openNotes({ entryId: brandId<ReminderId>({ value: ref.id }) });
    return;
  }
  const entry = entriesOf({ kind, state, now: Date.now(), choices: [], agentId: null }).find(
    (candidate) => valueKeyOf({ value: candidate.value }) === ref.id,
  );
  const sessionId = entry?.sessionId ?? null;
  if (kind === 'pullRequest' && sessionId !== null) {
    state.navigate({ to: branchPlace({ sessionId, tab: 'checks' }) });
    return;
  }
  if (sessionId !== null) {
    state.navigate({ to: sessionPlace({ sessionId }) });
    return;
  }
  if (kind === 'task') {
    const indexed = indexedRecordOf({ state, recordKey: ref.id });
    if (indexed === null) {
      openDestination({ id: 'inbox' });
      return;
    }
    openInboxStudio({
      focus: { provider: null, kind: null, recordKey: indexed.record.key, sessionId: null },
      workspaceId: indexed.workspaceId,
    });
    return;
  }
  if (kind === 'meeting') {
    void state.viewMeeting({ meetingId: brandId<MeetingId>({ value: ref.id }) });
    return;
  }
  if (kind === 'workflow') {
    openDestination({ id: 'workflows' });
    return;
  }
  openDestination({ id: 'board' });
};
