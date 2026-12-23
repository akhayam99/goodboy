import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  discard: vi.fn(),
  report: vi.fn(),
}));

vi.mock('../../meeting-recorder/meetingRecorderCommands', () => ({
  meetingRecorderCommands: { start: mocks.start },
}));
vi.mock('./discardEmptyAdHocMeeting', () => ({ discardEmptyAdHocMeeting: mocks.discard }));
vi.mock('./reportChipError', () => ({ reportChipError: mocks.report }));

import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { resumeTranscribeAfterModel } from './resumeTranscribeAfterModel';

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    mock.mockReset();
  }
  mocks.start.mockResolvedValue(undefined);
  mocks.discard.mockResolvedValue(undefined);
  useCallChipTranscribeStore.setState({
    intent: { kind: 'model', meetingKey: 'meeting-1', title: 'Slack huddle' },
    adhocMeetingKeys: ['meeting-1'],
  });
});

describe('resumeTranscribeAfterModel', () => {
  it('asks for the message without consent once the model is ready and clears the intent', async () => {
    await resumeTranscribeAfterModel({ meetingKey: 'meeting-1' });

    expect(mocks.start).toHaveBeenCalledWith({ meetingKey: 'meeting-1', hasConsent: false });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({ kind: 'none' });
    expect(mocks.discard).not.toHaveBeenCalled();
  });

  it('says why on the chip and removes the empty row of a call with no event when the start fails', async () => {
    mocks.start.mockRejectedValue(new Error('capture unavailable'));

    await resumeTranscribeAfterModel({ meetingKey: 'meeting-1' });

    expect(mocks.discard).toHaveBeenCalledWith({ meetingKey: 'meeting-1' });
    expect(useCallChipTranscribeStore.getState().intent).toEqual({
      kind: 'fault',
      title: "Couldn't start transcribing",
      reason: 'capture unavailable',
      retry: null,
    });
  });
});
