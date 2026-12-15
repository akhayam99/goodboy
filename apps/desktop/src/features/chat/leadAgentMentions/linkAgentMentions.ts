import type { AgentId } from '@goodboy/types';
import type { MentionCandidate } from './MentionCandidate';
import { MENTION_WORDS } from './mentionWords';
import { mentionTargetOf } from './mentionTargetOf';

type Params = {
  readonly text: string;
  readonly candidates: ReadonlyArray<MentionCandidate>;
};

type ProseParams = Params & {
  readonly linked: Set<AgentId>;
};

const FENCE = /^```([^\s`]*)\s*$/;

const PROTECTED =
  /^[^\n|]*\|[^\n]*$|`[^`]*`|\[\[[^\]\n]*\]\]|\[[^\]\n]*\]\([^)\n]*\)|https?:\/\/\S+/gm;

const WORDS = MENTION_WORDS.map(({ word }) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const MENTION = new RegExp(`(?<![\\p{L}\\p{N}_-])(${WORDS.join('|')})(?![\\p{L}\\p{N}_-])`, 'giu');

const linkProse = ({ text, candidates, linked }: ProseParams): string =>
  text.replace(MENTION, (whole: string, found: string) => {
    const entry = MENTION_WORDS.find(({ word }) => word === found.toLowerCase());
    if (entry === undefined) {
      return whole;
    }
    const target = mentionTargetOf({ kind: entry.kind, candidates });
    if (target === null || linked.has(target.id)) {
      return whole;
    }
    linked.add(target.id);
    return `[[agent:${target.id}|${entry.label}]]`;
  });

const linkSegment = ({ text, candidates, linked }: ProseParams): string => {
  let result = '';
  let cursor = 0;
  for (const block of text.matchAll(PROTECTED)) {
    const at = block.index ?? 0;
    result += linkProse({ text: text.slice(cursor, at), candidates, linked }) + block[0];
    cursor = at + block[0].length;
  }
  return result + linkProse({ text: text.slice(cursor), candidates, linked });
};

export const linkAgentMentions = ({ text, candidates }: Params): string => {
  if (candidates.length === 0) {
    return text;
  }
  const linked = new Set<AgentId>();
  const out: Array<string> = [];
  let prose: Array<string> = [];
  let isFenced = false;
  const flush = (): void => {
    if (prose.length > 0) {
      out.push(linkSegment({ text: prose.join('\n'), candidates, linked }));
      prose = [];
    }
  };
  for (const line of text.split('\n')) {
    if (isFenced) {
      out.push(line);
      isFenced = !FENCE.test(line);
      continue;
    }
    if (FENCE.test(line)) {
      flush();
      out.push(line);
      isFenced = true;
      continue;
    }
    prose.push(line);
  }
  flush();
  return out.join('\n');
};
