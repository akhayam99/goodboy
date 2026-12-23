import type { AppStore } from '../../../store/store';
import type { VoiceListenNote } from '../../../store/slices/voice/state';
import type { VoiceListenStatePayload, VoiceListenStop } from '../voiceTypes';
import { LISTEN_NOTES } from './listenNotes';

type Params = {
  readonly listen: VoiceListenStatePayload;
  readonly getState: () => AppStore;
};

type NoteParams = {
  readonly reason: VoiceListenStop | undefined;
};

const stopNoteOf = ({ reason }: NoteParams): VoiceListenNote | null => {
  if (reason === 'quiet') {
    return { text: LISTEN_NOTES.quiet, isFault: false };
  }
  if (reason === 'moved') {
    return { text: LISTEN_NOTES.moved, isFault: false };
  }
  if (reason === 'meeting') {
    return { text: LISTEN_NOTES.meetingStopped, isFault: false };
  }
  if (reason === 'device_lost') {
    return { text: LISTEN_NOTES.deviceLost, isFault: true };
  }
  return null;
};

export const hearListenState = ({ listen, getState }: Params): void => {
  const state = getState();
  const live = state.voiceListening;
  if (live === null || live.listenId !== listen.listenId) {
    return;
  }
  if (listen.state !== 'stopped') {
    state.voiceListenShow({ listenId: listen.listenId, state: listen.state });
    return;
  }
  state.voiceListenEnd({ note: stopNoteOf({ reason: listen.reason }) });
  if (listen.reason === 'blocked') {
    state.setVoiceMic({ mic: 'blocked' });
  }
};
