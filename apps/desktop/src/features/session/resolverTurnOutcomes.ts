import {
  extractAllCommentAnalysis,
  extractAllCommentNeedsInput,
  extractAllCommentNeedsRun,
  extractAllCommentReplies,
  extractAllCommentResolved,
  extractAllCommentWontfix,
} from '@goodboy/core/context';
import { ownValue } from '@goodboy/core/own-value';

export type ResolverThreadOutcome =
  | { readonly kind: 'resolved'; readonly commitSha: string; readonly reply?: string }
  | { readonly kind: 'wontfix'; readonly reason: string; readonly reply?: string }
  | { readonly kind: 'analyzed'; readonly reply?: string; readonly verdict?: 'fix' | 'wontfix' };

export type ResolverThreadQuestion = {
  readonly question: string;
  readonly options: ReadonlyArray<string>;
  readonly recommended: string | null;
};

type Params = {
  readonly assistantText: string;
  readonly previousOutcomes: Readonly<Record<string, ResolverThreadOutcome>>;
};

export type ResolverTurnOutcomes = {
  readonly outcomes: Readonly<Record<string, ResolverThreadOutcome>>;
  readonly turnOutcomes: Readonly<Record<string, ResolverThreadOutcome>>;
  readonly questions: Readonly<Record<string, ResolverThreadQuestion>>;
  readonly needsRun: Readonly<Record<string, string>>;
  readonly markerCount: number;
  readonly analysisVerdicts: Readonly<Record<string, 'fix' | 'wontfix'>>;
};

export const resolverTurnOutcomes = ({
  assistantText,
  previousOutcomes,
}: Params): ResolverTurnOutcomes => {
  const resolvedMarkers = extractAllCommentResolved(assistantText);
  const wontfixMarkers = extractAllCommentWontfix(assistantText);
  const analysisMarkers = extractAllCommentAnalysis(assistantText);
  const turnOutcomes = new Map<string, ResolverThreadOutcome>();
  for (const marker of resolvedMarkers) {
    turnOutcomes.set(marker.threadId, { kind: 'resolved', commitSha: marker.commitSha });
  }
  for (const marker of wontfixMarkers) {
    if (turnOutcomes.get(marker.threadId)?.kind === 'resolved') {
      continue;
    }
    turnOutcomes.set(marker.threadId, { kind: 'wontfix', reason: marker.reason });
  }
  for (const marker of analysisMarkers) {
    if (turnOutcomes.get(marker.threadId)?.kind === 'resolved') {
      continue;
    }
    turnOutcomes.set(marker.threadId, {
      kind: 'analyzed',
      reply: marker.summary,
      ...(marker.verdict === 'fix' && { verdict: 'fix' }),
    });
  }
  const questions = new Map<string, ResolverThreadQuestion>();
  const askedMarkers = extractAllCommentNeedsInput(assistantText).filter(
    (marker) => !turnOutcomes.has(marker.threadId),
  );
  for (const marker of askedMarkers) {
    questions.set(marker.threadId, {
      question: marker.question,
      options: marker.options,
      recommended: marker.recommended,
    });
  }
  const needsRunMarkers = extractAllCommentNeedsRun({ assistantText }).filter(
    (marker) => !turnOutcomes.has(marker.threadId) && !questions.has(marker.threadId),
  );
  const needsRun = Object.fromEntries(
    needsRunMarkers.map((marker) => [marker.threadId, marker.reason]),
  );
  let reworkedReplies = 0;
  for (const marker of extractAllCommentReplies(assistantText)) {
    if (questions.has(marker.threadId)) {
      continue;
    }
    const outcome =
      turnOutcomes.get(marker.threadId) ??
      ownValue({ table: previousOutcomes, key: marker.threadId });
    if (outcome === undefined) {
      continue;
    }
    if (!turnOutcomes.has(marker.threadId)) {
      reworkedReplies += 1;
    }
    turnOutcomes.set(marker.threadId, { ...outcome, reply: marker.body });
  }
  const markerCount =
    resolvedMarkers.length +
    wontfixMarkers.length +
    analysisMarkers.length +
    askedMarkers.length +
    needsRunMarkers.length +
    reworkedReplies;
  const settled = Object.fromEntries(turnOutcomes);
  return {
    outcomes: markerCount === 0 ? previousOutcomes : { ...previousOutcomes, ...settled },
    turnOutcomes: settled,
    questions: Object.fromEntries(questions),
    needsRun,
    markerCount,
    analysisVerdicts: Object.fromEntries(
      analysisMarkers.map((marker) => [marker.threadId, marker.verdict]),
    ),
  };
};
