export const MEETING_READ_LINES = {
  source: 'meetings',
  noHandle: 'Name a meeting with a handle of look.meetings.',
  deleted: 'That meeting was deleted.',
  noReport: 'This meeting has no report. Say so.',
  canCreate: 'A Create report button shows under your answer in the chat.',
  canReadSaid: 'look.said reads what was said, with why notInReport.',
  stillRecording: "Still recording, so this isn't all of it. Say so.",
  noTranscript: 'It has no transcript either.',
  reportFirst:
    'Read look.report of this meeting first. Only a question about who said something skips it, with why whoSaid.',
  notFound:
    "I didn't find that. It can still be there: try other words, in the language of the meeting.",
  noWord: 'There is no word to look for in that. Ask which word.',
  passagesRead: 'Three passages were read for this question. Answer with them.',
} as const;
