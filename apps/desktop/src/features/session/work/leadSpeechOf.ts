import type { LeadSpeechEvent } from '@goodboy/db';
import type { ProviderRunId, TurnEvent } from '@goodboy/types';
import type { LeadSpeech, LeadText } from './workTypes';

type Params = {
  readonly events: ReadonlyArray<TurnEvent | LeadSpeechEvent>;
  readonly missing: LeadSpeech['missing'];
};

type Block = {
  readonly runId: ProviderRunId;
  readonly startMs: number;
  endMs: number;
  readonly parts: Array<string>;
};

const QUIET_KINDS: ReadonlySet<string> = new Set([
  'usage',
  'tool_call_end',
  'provider_session_init',
]);

export const leadSpeechOf = ({ events, missing }: Params): LeadSpeech => {
  const texts: Array<LeadText> = [];
  const readMs: Array<number> = [];
  const edits = new Map<string, number>();
  let block: Block | null = null;
  const close = (): void => {
    if (block !== null) {
      texts.push({ startMs: block.startMs, endMs: block.endMs, text: block.parts.join('') });
    }
    block = null;
  };
  for (const event of events) {
    const atMs = Date.parse(event.at);
    if (event.kind === 'assistant_text') {
      const open: Block | null = block;
      if (open !== null && open.runId === event.runId) {
        open.parts.push(event.delta);
        open.endMs = atMs;
        continue;
      }
      close();
      block = { runId: event.runId, startMs: atMs, endMs: atMs, parts: [event.delta] };
      continue;
    }
    if (QUIET_KINDS.has(event.kind)) {
      continue;
    }
    close();
    if (event.kind === 'user_text') {
      readMs.push(atMs);
    }
    if (event.kind === 'lead_edit' && event.state === 'undone') {
      edits.delete(event.sha);
    }
    if (event.kind === 'lead_edit' && event.state !== 'undone') {
      edits.set(event.sha, atMs);
    }
  }
  close();
  const [first] = events;
  return {
    texts,
    readMs,
    editMs: [...edits.values()],
    fromMs: first === undefined ? null : Date.parse(first.at),
    missing,
  };
};
