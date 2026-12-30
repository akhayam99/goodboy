import { NO_MAIL_READER } from '../../mail/work/NO_MAIL_READER';
import { NO_THREAD_READER } from '../../team/work/NO_THREAD_READER';
import type { PrivateRead, PrivateReadId } from './privateReadTypes';

export const PRIVATE_READS: Readonly<Record<PrivateReadId, PrivateRead>> = {
  mail: {
    tools: ['look.mails', 'look.mail'],
    about: 'your mail',
    one: 'a mail',
    needs: null,
    noReader: NO_MAIL_READER,
    consent: null,
  },
  meetings: {
    tools: ['look.meetings', 'look.report', 'look.said'],
    about: 'your meetings',
    one: 'a meeting',
    needs: 'transcripts',
    noReader:
      'No connected provider can read a meeting without tools. Connect Claude, Copilot or OpenCode.',
    consent: {
      settingKey: 'voice.readsMeetings',
      title: 'Fido can read your meetings',
      detail: 'Titles, reports, and up to three passages of what was said',
      ask: 'I need your yes to read your meetings.',
      again: 'It is on. Ask again about the meeting.',
    },
  },
  threads: {
    tools: ['look.threads', 'look.thread'],
    about: 'your Slack threads',
    one: 'a thread',
    needs: null,
    noReader: NO_THREAD_READER,
    consent: {
      settingKey: 'voice.readsThreads',
      title: 'Fido can read your Slack threads',
      detail: 'Public channels you follow: up to ten threads, or the one you ask about',
      ask: 'I need your yes to read your Slack threads.',
      again: 'It is on. Ask again about the thread.',
    },
  },
};
