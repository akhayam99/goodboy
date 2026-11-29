export const TRANSCRIBE_CHIP_COPY = {
  transcribeLabel: 'Transcribe this call',
  pauseLabel: 'Pause',
  resumeLabel: 'Resume',
  stopLabel: 'Stop',
  stopAndDeleteLabel: 'Stop and delete',
  retryLabel: 'Retry',
  closeLabel: 'Close',
  openMeetingLabel: 'Open meeting',
  settingsLabel: 'Open System Settings',
  hiddenLine:
    'Hidden from screen sharing and recordings. Shows the state and time, never the text.',
  modelChecking: 'Checking the speech model.',
  waitingLine:
    'Waiting for call audio. This is normal in a waiting room or while everyone is muted.',
  pausedLine: 'Nothing is heard while paused. The gap shows in the transcript.',
  micOnlyLine:
    'Goodboy hears your mic but not the call. macOS needs System Audio Recording for Goodboy.',
  callOnlyLine:
    'Goodboy hears the call but not you. Microphone access is off for Goodboy, or this Mac has no input.',
  writingLine:
    'Capture stopped. Goodboy keeps writing, and the dot stays in the top bar until the text is saved.',
  failedLine: "Couldn't start transcribing.",
  savedTitle: 'Transcript saved',
  savedLine: 'The audio is deleted. Tell voices apart and prepare a report on the meeting page.',
  noticeCopiedLabel: 'Copied',
} as const;
