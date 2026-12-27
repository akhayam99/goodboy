import { Link2, Microphone, Play, Square } from '@goodboy/ui/icons';
import { START_TRANSCRIBING_COPY } from '../../meetings/copy/startTranscribingCopy';
import { TRANSCRIBE_CHIP_COPY } from '../../calendar/chip/transcribeChipCopy';
import { BLOCKED_LINE } from '../../meetings/meetingBarOf';
import type { EventActionTarget, ObjectKindDefinition } from '../types';

export type EventTranscribing = 'none' | 'can-start' | 'elsewhere' | 'on';

export type EventFacts = {
  readonly link: string | null;
  readonly transcribing: EventTranscribing;
  readonly onJoin: () => void | Promise<void>;
  readonly onStart: () => Promise<void>;
  readonly onStop: () => Promise<void>;
};

export const EVENT_KIND: ObjectKindDefinition<EventActionTarget, EventFacts> = {
  noun: 'event',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'event.join',
      label: 'Join call',
      icon: Play,
      group: 'next',
      when: ({ facts }) => facts.link !== null,
      run: ({ facts }) => facts.onJoin(),
    },
    {
      id: 'event.startTranscript',
      label: START_TRANSCRIBING_COPY.startLabel,
      icon: Microphone,
      group: 'act',
      when: ({ facts }) => facts.transcribing === 'can-start' || facts.transcribing === 'elsewhere',
      blockedReason: ({ facts }) => (facts.transcribing === 'elsewhere' ? BLOCKED_LINE : null),
      run: ({ facts }) => facts.onStart(),
    },
    {
      id: 'event.copyLink',
      label: 'Copy link',
      icon: Link2,
      group: 'copy',
      when: ({ facts }) => facts.link !== null,
      run: ({ facts, env }) => env.copyText({ text: facts.link ?? '' }),
    },
    {
      id: 'event.stopTranscript',
      label: TRANSCRIBE_CHIP_COPY.stopLabel,
      icon: Square,
      group: 'stop',
      when: ({ facts }) => facts.transcribing === 'on',
      run: ({ facts }) => facts.onStop(),
    },
  ],
};
