import {
  canRerunChecks,
  checksRunOfResult,
  checksTextOf,
  outcomeLineOf,
  parseOutcomeLine,
  publishOfResult,
  stripOutcomeLine,
  type OutcomeLine,
} from '@goodboy/core/auto';
import type { AutoOutcome } from '@goodboy/db';
import { delegationReasonTextOf } from '../delegationReasonTextOf';
import { publishLineOf, type PublishLine } from './publishLineOf';
import { isJsonRecord, listField, numberField, recordField, textField } from './readJson';

type ResultCheckView = Readonly<{
  name: string;
  status: 'pass' | 'fail' | 'unknown';
  isClaimed: boolean;
}>;

type ResultArtifactView = Readonly<{
  artifactId: string;
  kind: string;
  title: string;
  revision: number | null;
}>;

export type ResultEnvelopeView = Readonly<{
  verdict: 'ok' | 'not_ok' | 'blocked' | null;
  said: string;
  needs: string;
  notes: ReadonlyArray<string>;
}>;

export type DelegationResultView = Readonly<{
  outcomeLine: OutcomeLine | null;
  summary: string | null;
  envelope: ResultEnvelopeView | null;
  changedFileCount: number;
  changedPaths: ReadonlyArray<string>;
  checks: ReadonlyArray<ResultCheckView>;
  artifacts: ReadonlyArray<ResultArtifactView>;
  questions: ReadonlyArray<string>;
  reason: string | null;
  reasonText: string | null;
  remoteText: string | null;
  checksText: string | null;
  checksVerdict: 'green' | 'red' | 'not_checked' | null;
  canRerunChecks: boolean;
  publish: PublishLine | null;
}>;

const REMOTE_MOVED_CARD = 'The branch changed online while this agent worked.';
const REMOTE_UNKNOWN_CARD = "Couldn't check whether the branch changed online.";

const remoteTextOf = ({ value }: StatusParams): string | null => {
  if (value === 'moved') {
    return REMOTE_MOVED_CARD;
  }
  return value === 'unknown' ? REMOTE_UNKNOWN_CARD : null;
};

type StatusParams = {
  readonly value: string | null;
};

const checkStatusOf = ({ value }: StatusParams): ResultCheckView['status'] =>
  value === 'pass' || value === 'fail' ? value : 'unknown';

const checkOf = (value: unknown): ResultCheckView | null => {
  const name = textField({ source: value, key: 'name' });
  if (name === null) {
    return null;
  }
  return {
    name,
    status: checkStatusOf({ value: textField({ source: value, key: 'status' }) }),
    isClaimed: textField({ source: value, key: 'source' }) === 'child_claim',
  };
};

const artifactOf = (value: unknown): ResultArtifactView | null => {
  const artifactId = textField({ source: value, key: 'id' });
  const title = textField({ source: value, key: 'title' });
  if (artifactId === null || title === null) {
    return null;
  }
  return {
    artifactId,
    kind: textField({ source: value, key: 'kind' }) ?? 'artifact',
    title,
    revision: numberField({ source: value, key: 'revision' }),
  };
};

type VerdictParams = {
  readonly value: unknown;
};

const envelopeVerdictOf = ({ value }: VerdictParams): ResultEnvelopeView['verdict'] => {
  if (value === 'ok' || value === 'not_ok' || value === 'blocked') {
    return value;
  }
  return null;
};

type EnvelopeParams = {
  readonly source: unknown;
};

const envelopeOf = ({ source }: EnvelopeParams): ResultEnvelopeView | null => {
  if (!isJsonRecord(source)) {
    return null;
  }
  const said = source['said'];
  const needs = source['needs'];
  const notes = source['notes'];
  const verdict = envelopeVerdictOf({ value: source['verdict'] });
  if (
    (source['verdict'] != null && verdict === null) ||
    typeof said !== 'string' ||
    typeof needs !== 'string' ||
    !Array.isArray(notes) ||
    !notes.every((note: unknown): note is string => typeof note === 'string')
  ) {
    return null;
  }
  if (verdict === null && said.trim() === '') {
    return null;
  }
  return { verdict, said: said.trim(), needs: needs.trim(), notes };
};

type PathParams = {
  readonly files: ReadonlyArray<unknown>;
};

const changedPathsOf = ({ files }: PathParams): ReadonlyArray<string> =>
  files.flatMap((file) => {
    const path = textField({ source: file, key: 'path' });
    return path === null ? [] : [path];
  });

const AUTO_OUTCOMES: ReadonlyArray<AutoOutcome> = [
  'completed',
  'failed',
  'blocked',
  'stopped',
  'timed_out',
];

const autoOutcomeOf = ({ value }: StatusParams): AutoOutcome | null =>
  AUTO_OUTCOMES.find((candidate) => candidate === value) ?? null;

type MappedParams<Item> = {
  readonly items: ReadonlyArray<unknown>;
  readonly read: (value: unknown) => Item | null;
};

const mapped = <Item>({ items, read }: MappedParams<Item>): ReadonlyArray<Item> =>
  items.flatMap((item) => {
    const one = read(item);
    return one === null ? [] : [one];
  });

type SummaryParams = {
  readonly summary: string | null;
};

const proseSummaryOf = ({ summary }: SummaryParams): string | null => {
  if (summary === null) {
    return null;
  }
  const prose = stripOutcomeLine({ text: summary });
  return prose === '' ? null : prose;
};

type Params = {
  readonly result: unknown;
  readonly outcome?: AutoOutcome | null;
};

export const delegationResultOf = ({
  result,
  outcome: givenOutcome,
}: Params): DelegationResultView | null => {
  if (!isJsonRecord(result)) {
    return null;
  }
  const declared = recordField({ source: result, key: 'declared' });
  const verified = recordField({ source: result, key: 'verified' });
  const isOutcomeGiven = givenOutcome !== undefined;
  const outcome = isOutcomeGiven
    ? givenOutcome
    : autoOutcomeOf({ value: textField({ source: result, key: 'outcome' }) });
  const reasonOf = isOutcomeGiven ? null : textField({ source: result, key: 'reason' });
  const checks = mapped({ items: listField({ source: verified, key: 'checks' }), read: checkOf });
  const checksRun = checksRunOfResult({ result });
  const publish = publishOfResult({ result });
  const declaredSummary = textField({ source: declared, key: 'summary' });
  const changedFiles = listField({ source: verified, key: 'changedFiles' });
  const summary = proseSummaryOf({ summary: declaredSummary });
  const reasonText = delegationReasonTextOf({ reason: reasonOf });
  return {
    outcomeLine: outcomeLineOf({
      modelLine:
        declaredSummary === null || isOutcomeGiven
          ? null
          : parseOutcomeLine({ text: declaredSummary }),
      outcome,
      checksRun,
      checks: checks.map((check) => ({
        name: check.name,
        status: check.status,
        source: check.isClaimed ? 'child_claim' : 'harness',
      })),
      publish,
      failure: reasonText,
    }),
    publish: publish === null ? null : publishLineOf({ publish }),
    checksText:
      checksRun === null
        ? null
        : checksTextOf({
            run: checksRun,
            checks: checks.map((check) => ({
              name: check.name,
              status: check.status,
              source: check.isClaimed ? 'child_claim' : 'harness',
            })),
          }),
    checksVerdict: checksRun?.verdict ?? null,
    canRerunChecks: checksRun !== null && canRerunChecks({ run: checksRun }),
    summary,
    envelope: envelopeOf({ source: recordField({ source: declared, key: 'envelope' }) }),
    changedFileCount: changedFiles.length,
    changedPaths: changedPathsOf({ files: changedFiles }),
    checks,
    artifacts: mapped({ items: listField({ source: result, key: 'artifacts' }), read: artifactOf }),
    questions: mapped({
      items: listField({ source: result, key: 'openQuestions' }),
      read: (value) => textField({ source: value, key: 'text' }),
    }),
    reason: reasonOf,
    reasonText,
    remoteText: remoteTextOf({
      value: textField({
        source: recordField({ source: verified, key: 'remote' }),
        key: 'status',
      }),
    }),
  };
};
