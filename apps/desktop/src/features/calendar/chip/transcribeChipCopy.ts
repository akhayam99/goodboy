export const TRANSCRIBE_CHIP_COPY = {
  transcribeLabel: 'Transcribe this call',
  pauseLabel: 'Pause transcript',
  resumeLabel: 'Resume transcript',
  stopLabel: 'Stop transcript',
  retryLabel: 'Retry',
  closeLabel: 'Close',
  openMeetingLabel: 'Open meeting',
  settingsLabel: 'Open System Settings',
  hiddenLine:
    "I'm hidden from screen sharing and recordings. I show the state and time, never the text.",
  modelChecking: 'Checking the speech model.',
  waitingLine: "I haven't heard the call yet. A waiting room or a silent call is normal.",
  pausedLine: 'I hear nothing while paused. The transcript shows the gap.',
  micOnlyLine:
    'I hear your mic but not the call. Allow System Audio Recording for Goodboy in System Settings.',
  callOnlyLine:
    'I hear the call but not you. Allow Microphone for Goodboy in System Settings, or plug in an input.',
  writingLine:
    "I've stopped listening. I'm still writing the text, and the dot stays until I save it.",
  failedLine: "I couldn't start transcribing.",
  noAnswerLine: "I didn't answer. Try again.",
  unknownLinkLine: "This link isn't from a call app I know.",
  savedTitle: 'Transcript saved',
  savedLine: 'I kept the text and no audio. Open the meeting to name voices and prepare a report.',
  holdingLineStart: "I'm holding notices until",
  noticeCopiedLabel: 'Copied',
} as const;
