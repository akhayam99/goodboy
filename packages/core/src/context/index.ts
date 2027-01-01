export { ContextEngine, type ContextEngineDeps } from './engine';
export {
  assertSlotKey,
  InvalidSlotKeyError,
  isSlotKey,
  LEAD_LOCKS_SLOT,
  OUTSIDE_TEXT_SLOT,
  LEAD_SLOT_KEYS,
  LEAD_SUMMARY_HEADINGS,
  serializeSlots,
  SLOT_KEYS,
  SLOT_LABELS,
  type SlotKey,
} from './slots';
export { budgetedSlotsOf } from './budgetedSlotsOf';
export { LEAD_NOTES_BUDGETS, PREAMBLE_SLOT_TOTAL_BUDGET, SLOT_BUDGETS } from './budgets';
export { keepLockedHeadings } from './keepLockedHeadings';
export { leadNotesOf, type LeadNoteKey } from './leadNotesOf';
export type { NoteVoices } from './noteVoices';
export { STANDING_SLOT, standingOf, type Standing } from './standingOf';
export { type SentPart } from './shareRoomOf';
export { leadSectionBodyOf } from './leadSectionBodyOf';
export { leadSummaryOf } from './leadSummaryOf';
export { lockedHeadingsOf } from './lockedHeadingsOf';
export { lockedHeadingsOfSlot } from './lockedHeadingsOfSlot';
export { withLockedHeading } from './withLockedHeading';
export {
  assessPlanReadiness,
  extractAllCommentAnalysis,
  extractAllCommentNeedsInput,
  extractAllCommentNeedsRun,
  extractAllCommentReplies,
  extractAllCommentResolved,
  extractAllCommentWontfix,
  extractHistoryReport,
  extractScribeText,
  extractClusterDone,
  extractClustersFromMarker,
  extractCommentAnalysis,
  extractCommentResolved,
  extractCommentVerdict,
  extractCommentWontfix,
  extractFanOut,
  extractFilesTouched,
  extractHandoff,
  extractMarkers,
  extractMaterializeRequests,
  extractOpenQuestionAnswer,
  extractPlanFromMarker,
  extractReviewComments,
  extractScoutDomains,
  extractScoutSplit,
  extractStepDone,
  extractStuckMarker,
  hasBlockingQuestion,
  isOpenQuestionAnswerText,
  isReviewThreadId,
  mergeIntoSlot,
  openQuestionAnswerBodyOf,
  openQuestionAnswerLineOf,
  removeFromSlot,
  stripControlMarkers,
  wrapOpenQuestionAnswers,
  type ExtractedCluster,
  type ExtractedFanOutArea,
  type ExtractedScoutArea,
  type ExtractedCommentAnalysis,
  type ExtractedCommentNeedsRun,
  type ExtractedCommentReply,
  type ExtractedCommentResolution,
  type ExtractedCommentVerdict,
  type CommentVerdictKind,
  type ExtractedCommentWontfix,
  type ExtractedHistoryReport,
  type ExtractedScribeText,
  type ExtractedHandoff,
  type ExtractedMaterializeRequest,
  type ExtractedPlan,
  type ExtractedReviewComment,
  type PlanReadinessInput,
  type PlanReadinessResult,
} from './extractors';
export { extractDecisionOps, type ExtractedDecisionOp } from './marker-parsing';
export {
  activeDecisionsNewestFirst,
  applyDecisionOps,
  CONSOLIDATION_OP_KINDS,
  countDecisionChanges,
  hasVisibleDecisionChange,
  isLedgerOverBudget,
  normalizeDecisionText,
  reconcileDecisionsText,
  renderDecisionsSlot,
  seedDecisionLedger,
  type ApplyDecisionOpsResult,
  type DecisionActor,
  type DecisionChange,
  type DecisionChangeCounts,
  type DecisionOp,
  type DecisionRejection,
  type DecisionRejectionReason,
} from './decisions-ledger';
export {
  applyDecisionOpsToSession,
  loadDecisionLedger,
  type AppliedDecisionOps,
} from './decisions-ledger-store';
export { extractProseQuestion } from './prose-question';
export {
  autoPopulateContext,
  type AutoPopulateInput,
  type AutoPopulateResult,
} from './auto-populate';
export {
  addQuestionsToSlot,
  removeQuestionsFromSlot,
  removeSessionQuestionsFromSlots,
} from './slot-questions';
export {
  parseSummaryDocument,
  SUMMARY_SECTION_TITLES,
  type SummaryDocument,
  type SummarySectionKey,
} from './summary-document';
