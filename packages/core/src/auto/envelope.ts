import { isRecord } from '@goodboy/types/helpers';
import type { ChildCompletion } from './closing';
import {
  AUTO_ENVELOPE_NEEDS_CHARS,
  AUTO_ENVELOPE_NOTE_CHARS,
  AUTO_ENVELOPE_NOTES_MAX,
} from './limits';
import { oneLine } from './oneLine';

export type EnvelopeVerdict = 'ok' | 'not_ok' | 'blocked';

export type DeclaredVerdict = Exclude<EnvelopeVerdict, 'blocked'>;

export type ChildEnvelope = Readonly<{
  verdict: EnvelopeVerdict | null;
  said: string;
  needs: string;
  notes: ReadonlyArray<string>;
}>;

const NEEDS_LINE_RE = /^needs:\s*(\S.*)$/i;
const BULLET_RE = /^(?:[-*]|\d{1,3}[.)])\s+/;
const VERDICT_GAP_RE = /[\s-]+/g;
const VERDICTS: ReadonlyArray<EnvelopeVerdict> = ['ok', 'not_ok', 'blocked'];

type DeclaredVerdictParams = {
  readonly value: string | undefined;
};

export const declaredVerdictOf = ({ value }: DeclaredVerdictParams): DeclaredVerdict | null => {
  const key = (value ?? '').trim().toLowerCase().replace(VERDICT_GAP_RE, '_');
  if (key === 'ok' || key === 'not_ok') {
    return key;
  }
  return null;
};

type EnvelopeParams = {
  readonly lines: ReadonlyArray<string>;
  readonly said: string;
  readonly needs: string | null;
  readonly completion: ChildCompletion;
  readonly declared: DeclaredVerdict | null;
};

const envelopeVerdictOf = ({
  completion,
  declared,
}: Pick<EnvelopeParams, 'completion' | 'declared'>): EnvelopeVerdict | null => {
  if (completion === 'blocked') {
    return 'blocked';
  }
  if (completion === 'done') {
    return declared ?? 'ok';
  }
  return null;
};

export const EMPTY_ENVELOPE: ChildEnvelope = { verdict: null, said: '', needs: '', notes: [] };

type NeedsCapParams = {
  readonly text: string;
};

const needsCapped = ({ text }: NeedsCapParams): string => {
  const flat = oneLine({ text });
  return flat.length <= AUTO_ENVELOPE_NEEDS_CHARS
    ? flat
    : `${flat.slice(0, AUTO_ENVELOPE_NEEDS_CHARS - 3)}...`;
};

export const childEnvelopeOf = ({
  lines,
  said,
  needs,
  completion,
  declared,
}: EnvelopeParams): ChildEnvelope => {
  if (said === '') {
    return EMPTY_ENVELOPE;
  }
  const cleaned = lines
    .map((line) => line.trim().replace(BULLET_RE, '').trim())
    .filter((line) => line !== '');
  const needsLine = cleaned
    .map((line) => NEEDS_LINE_RE.exec(line)?.[1])
    .find((text) => text !== undefined);
  const needsText = needsCapped({ text: needs ?? needsLine ?? '' });
  const kept = cleaned
    .filter((line) => !NEEDS_LINE_RE.test(line))
    .filter((line) => needsText === '' || needsCapped({ text: line }) !== needsText);
  return {
    verdict: envelopeVerdictOf({ completion, declared }),
    said,
    needs: needsText,
    notes: kept
      .slice(0, AUTO_ENVELOPE_NOTES_MAX)
      .map((line) => oneLine({ text: line, max: AUTO_ENVELOPE_NOTE_CHARS })),
  };
};

type StoredParams = {
  readonly value: unknown;
};

const verdictOfStored = ({ value }: StoredParams): EnvelopeVerdict | null =>
  VERDICTS.find((candidate) => candidate === value) ?? null;

export const storedEnvelopeOf = ({ value }: StoredParams): ChildEnvelope | null => {
  if (!isRecord(value)) {
    return null;
  }
  const raw = value['verdict'];
  const verdict = verdictOfStored({ value: raw });
  const said = value['said'];
  const needs = value['needs'];
  const notes = value['notes'];
  if (
    (raw !== null && verdict === null) ||
    typeof said !== 'string' ||
    typeof needs !== 'string' ||
    !Array.isArray(notes) ||
    !notes.every((note: unknown): note is string => typeof note === 'string')
  ) {
    return null;
  }
  if (verdict === null && said === '') {
    return null;
  }
  return { verdict, said, needs, notes: notes.slice(0, AUTO_ENVELOPE_NOTES_MAX) };
};
