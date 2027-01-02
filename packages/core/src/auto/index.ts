export {
  AUTO_AUX_RESERVATION_USD,
  AUTO_BRIEF_VERSION,
  AUTO_CHILD_IDLE_MINUTES,
  AUTO_DELEGATION_DEADLINE_MINUTES,
  AUTO_DELIVERY_ARTIFACT_CHARS,
  AUTO_STALE_DECIDE_MS,
  AUTO_FACTS_FETCH_MS,
  AUTO_LEAD_EXCHANGES,
  AUTO_MAX_RUNNING_CHILDREN,
  AUTO_OUTBOX_CLAIM_MS,
  AUTO_OWNER_LEASE_MS,
  AUTO_RETURNS_WINDOW_MS,
  AUTO_CHILD_MESSAGE_CHARS,
  AUTO_REVISE_ASK_CHARS,
  AUTO_SUBSTEPS_PER_PARENT,
  AUTO_TREE_DEPTH,
  AUTO_TREE_LIMITS,
  AUTO_TURN_CEILING_USD,
} from './limits';

export { delegationDepthOf, isAutoSubstepRole, parseSubstepNeeds, substepLinkOf } from './substep';

export type { AutoSubstepRole, SubstepLink } from './substep';

export type { AdmissionParentFacts, AdmissionSubstep } from './substepAdmission';

export {
  autoBudgetOf,
  autoBudgetLabel,
  autoBudgetPromptLine,
  autoBudgetUsedUsd,
  isAutoBudgetLow,
  autoRemainingForGates,
  autoTreeSpendOf,
  capTextOf,
  type AutoBudgetFacts,
} from './budget';

export {
  artifactOutline,
  buildArtifactLedgerBlock,
  effectiveApproval,
  type AutoApprovalView,
  type AutoLedgerEntry,
} from './ledger';

export { autoTreeCapUsd, type AutoTreeCapParams } from './treeCap';

export { autoTreeLimitOf } from './treeLimitOf';

export { diagnoseResume, type DiagnoseResumeParams, type ResumeVerdict } from './resumeAdmission';

export {
  diagnoseAdmission,
  type AdmissionArtifactFacts,
  type AdmissionArtifactRef,
  type AdmissionChild,
  type AdmissionChildRefusal,
  type AdmissionLiveArtifact,
  type AdmissionPermissions,
  type AdmissionSnapshot,
  type AdmissionVerdict,
} from './admission';

export { LEND_BROWSER_VERBS, isLendActingRole, isLendReadingRole } from './lendReaders';

export { browserActLineOf } from './browserActLineOf';
export { ONE_BROWSER_LINE } from './oneBrowserLine';
export { withoutBrowserActLine } from './withoutBrowserActLine';
export { browserAskOf, type BrowserAsk } from './browserAskOf';
export { browserStartOf } from './browserStartOf';
export { NOT_RESTARTED_REASON, REPLACED_REASON } from './declineReasons';
export { isAdmissionPlanGateOn } from './isAdmissionPlanGateOn';
export { startWaitOf, type StartWait } from './startWaitOf';
export { sameBriefRelaunchRefusalOf } from './sameBriefRelaunchRefusalOf';

export { admissionChildRefusals } from './admissionChildRefusals';

export {
  AUTO_MOUNTED_CODE,
  AUTO_NOTED_CODE,
  AUTO_REFUSAL_CODES,
  isAutoMountedCode,
  isAutoNoteCode,
  type AutoRefusalCode,
} from './refusals';

export { AUTO_REFUSAL_USER_REASON, autoRefusalUserReason } from './refusalUserReason';

export { refusalStreakOf, type RefusalStreak, type StreakRow } from './refusalStreakOf';

export {
  AUTO_LEVELS,
  DEFAULT_AUTO_LEVEL,
  parseAutoLevel,
  toolModeOfLevel,
  type AutoLevel,
} from './level';

export { chosenModeOf, heldModeOf, levelWithin, toolModeWithin } from './modeHold';

export { levelGateOf, type LevelPermissionAction } from './levelGate';
export { waitingPlanOf } from './waitingPlanOf';
export { approvalRefusalTextOf } from './approvalRefusalText';
export {
  approvalOnWordOf,
  type ApprovalMessageFact,
  type ApprovalOnWordOutcome,
  type ApprovalOnWordRefusal,
  type ApprovalPlanFact,
} from './approvalOnWordOf';

export {
  LEAD_LOCKED_ROWS,
  LEAD_PERMISSION_KEYS,
  LEAD_PERMISSION_PRESETS,
  LEAD_PERMISSION_VALUES,
  leadPermissionsOf,
  type LeadLockedRow,
  type LeadPermissionKey,
  type LeadPermissions,
  type LeadPermissionsParams,
  type LeadPermissionRows,
  type LeadPermissionValue,
} from './permissions';

export {
  leadStopOf,
  type LeadStop,
  type LeadStopFacts,
  type LeadStopReason,
  type LeadStopState,
} from './leadStopOf';

export { outcomeLineOf, parseOutcomeLine, stripOutcomeLine } from './outcome';

export type { OutcomeLine } from './outcome';

export { AUTO_SYSTEM_PROMPT, buildAutoSystemPrompt } from './prompt';

export { weightsMenuOf } from './weightsMenu';
export {
  DEFAULT_PULL_REQUEST_FROM,
  FAIL_CLOSED_PULL_REQUEST_FROM,
  PULL_REQUEST_FROM_VALUES,
  parsePullRequestFrom,
  pullRequestLineOf,
  pullRequestRowOf,
  type PullRequestFrom,
  type PullRequestRow,
} from './pullRequestReach';
export {
  DEFAULT_MERGE_REACH,
  FAIL_CLOSED_MERGE_REACH,
  MERGE_REACH_METHODS,
  MERGE_REACH_VALUES,
  parseMergeReach,
  runMergeChoiceOf,
  type MergeReach,
  type MergeReachSetting,
} from './mergeReach';

export {
  parseRevisionFromTurn,
  type ParseRevisionParams,
  type RevisionFailure,
  type RevisionParseOutcome,
} from './revisionParse';

export {
  attributeChanges,
  type AttributeChangesParams,
  type AttributedChanges,
  type MountSnapshot,
  type SnapshotEntry,
} from './attribution';

export {
  changeGateOf,
  changeRefusalOf,
  isChangeGateOn,
  isDependencyPatchNeeded,
  type ChangeGateVerdict,
  type ChangeRules,
  type ChangeStage,
} from './changeGate';
export { pathsOfPatch, type PathsOfPatchParams } from './patchPaths';
export { changedLinesOfPatch } from './patchLineCount';
export { isModelNamedIn, isPullNamedIn, isReviewAskedIn } from './userAskOf';
export {
  isReviewDeferred,
  isReviewWarranted,
  reviewRefusalOf,
  reviewWorkOf,
  reviewWorkOfPatch,
  type ReviewDelegation,
  type ReviewWork,
} from './reviewGate';

export {
  AUTO_BLOCK_REASONS,
  AUTO_BLOCK_TEXT,
  AUTO_STALE_DECIDE_TEXT,
  turnGate,
  type AutoBlockReason,
  type TurnGateParams,
} from './turnGate';

export { autoRefusedBlockText, isAutoGateBlock, isAutoRefusedBlock } from './isAutoGateBlock';

export { isAutoBudgetBlock } from './isAutoBudgetBlock';

export { isSoloFinish, type SoloDelegation } from './isSoloFinish';

export { floorRefusalsOf, isSecondNotOk } from './runMoveOf';

export { autoBlockShownText } from './autoBlockShownText';

export { LEGACY_GATE_TEXTS } from './legacyGateTexts';

export { AUTO_REFUSAL_TEXT, describeAutoRefusal, type RefusalChild } from './refusalText';

export { isAutoGitConfined, isAutoProviderResuming, isReadOnlyEnforced } from './providers';

export {
  DELEGATE_FIELD_CHARS,
  DELEGATE_LIST_MAX,
  DELEGATE_REASON_CHARS,
  DELEGATE_REVISES_SHAPE,
  DELEGATE_TASK_CHARS,
  DELEGATE_TITLE_WORDS,
  hashDelegateChildren,
  parseDelegateSpec,
  type DelegateChildRefusal,
  type DelegateChildSpec,
  type DelegateRevise,
  type DelegateSpecOutcome,
  delegateCardWordsOf,
} from './delegateSpec';

export { composeBriefDecisions, decisionNumberOf, type BriefDecisionRow } from './briefDecisions';

export {
  composeBranchFacts,
  type BranchFacts,
  type BranchFactsCheck,
  type BranchFactsCommit,
  type BranchFactsPart,
  type BranchFactsRequest,
  type BranchFactsThread,
} from './branchFacts';

export {
  DEPENDENCY_FILES,
  OFFLINE_PACKAGE_MANAGERS,
  PACKAGE_MANAGERS,
  PROTECTED_FILE_PATTERNS,
  guardedPatternsOf,
  isPathInPattern,
  launchGuardOf,
  launchGuardRulesOf,
  needSubjectOf,
  parseLaunchGuard,
  storedLaunchGuardOf,
  type LaunchAllowance,
  type LaunchGuard,
  type LaunchGuardEnv,
  type LaunchGuardRows,
  type LaunchGuardRules,
  type LaunchGuardValue,
  type PackageManager,
} from './launchGuard';

export {
  composeAnswerKickoff,
  composeDelegationKickoff,
  kickoffGuidanceOf,
  launchGuardBriefOf,
  type AnswerKickoffParams,
  type DelegationKickoffParams,
  type KickoffArtifactInput,
  type KickoffHistoryEntry,
  type KickoffRevise,
} from './kickoff';

export { patchLineCountsOf, type PathLineCount } from './patchLineCounts';

export {
  childEnvelopeOf,
  declaredVerdictOf,
  storedEnvelopeOf,
  type ChildEnvelope,
  type EnvelopeVerdict,
} from './envelope';

export { verdictWordOf, type VerdictWord } from './envelopeLines';

export {
  ATTACHMENTS_HEADER,
  ATTACHMENT_RESOLVER_ROLES,
  ATTACHMENT_STATES,
  AUTO_ATTACH_MAX,
  attachmentStateOf,
  attachmentsCitedIn,
  attachmentsForChildOf,
  attachmentsNamedBy,
  attachmentsOutlineOf,
  attachmentsResolvedBy,
  isAttachmentNamed,
  type AttachmentReport,
  type AttachmentSelection,
  type AttachmentState,
} from './attachmentStates';

export {
  parseChildClosing,
  type ChildClosing,
  type ChildCompletion,
  type ChildNeeds,
  type ChildQuestion,
  type ChildReturn,
} from './closing';

export {
  DELEGATION_RESULT_SCHEMA_VERSION,
  DELEGATION_SUMMARY_CHARS,
  NO_CLOSING_REASON,
  buildDelegationResult,
  renderDelegationResult,
  resolveDelegationOutcome,
  storedResultOf,
  type BuildResultParams,
  type DelegationOutcome,
  type DelegationResultV1,
  type FileOwnership,
  type ProcessExit,
  type ResolveOutcomeParams,
  type ResolvedOutcome,
  type ResultArtifact,
  type ResultChangedFile,
  type ResultChangedTotals,
  type ChecksNotRunReason,
  type ResultCheck,
  type ResultChecksRun,
  type ResultSetAside,
  type ResultQuestion,
  type ResultRemote,
  DELIVERED_WITH_NOTE_REASON,
} from './result';

export {
  AUTO_CHECK_TIMEOUT_MS,
  canRerunChecks,
  checksRunOfResult,
  checksTextOf,
  checksVerdictOf,
  missingChecksOf,
  notCheckedOf,
  type CheckReport,
  type ChecksVerdict,
} from './checks';

export {
  CHECKS_RED_HOLD,
  PUBLISH_MAX_TRIES,
  canPutBackPublish,
  canRetryPublish,
  isPublishAskedOf,
  parseDelegatePublish,
  publishGateOf,
  publishOfRequest,
  publishOfResult,
  publishTextOf,
  type DelegatePublish,
  type PublishGate,
  type PublishMode,
  type PublishState,
  type ResultPublish,
} from './publish';

export {
  pullRequestAskTextOf,
  pullRequestOfResult,
  pullRequestTextVersionOf,
  type ResultMergeAsk,
  type ResultPullRequest,
} from './pullRequestAsk';

export { remoteVerdictOf, type RemoteRead, type RemoteVerdictParams } from './remoteWatch';

export {
  EMPTY_USER_FACTS,
  isQuestionPayload,
  isResultsPayload,
  isRefusalPayload,
  isUserOrigin,
  isUserPayload,
  mountNoteOf,
  markedOwnTextOf,
  storedDeliveryOf,
  storedOwnTextOf,
  storedUserOriginOf,
  storedUserTextOf,
  USER_ORIGINS,
  type MountNote,
  type QuestionPayload,
  type ResultsPayload,
  type StoredDelivery,
  type StoredUserOrigin,
  type UserFacts,
  type UserOrigin,
  type RefusalPayload,
  type UserPayload,
} from './outboxPayload';

export {
  buildArtifactBodiesBlock,
  buildStateDigest,
  type ArtifactBodiesParams,
  type DeliveryArtifactBody,
  type DigestDelegation,
  type DigestQuestion,
  type StateDigestParams,
} from './digest';

export {
  AUTO_APPROVE_SHAPE,
  AUTO_BLOCK_CLOSE,
  AUTO_BLOCK_OPEN,
  AUTO_CLOSE_AS,
  AUTO_CLOSE_SHAPE,
  parseAutoBlock,
  parseAutoCloseBlocks,
  parseAutoMountBlocks,
  parseAutoNoteBlocks,
  parseAutoPlanBlocks,
  type AutoCloseAs,
  type AutoBlock,
  type AutoBlockOutcome,
  type ParseAutoBlockParams,
} from './autoBlock';

export { parseProposeSpec } from './proposeSpec';

export {
  LEAD_EDIT_MAX_FILES,
  LEAD_EDIT_MAX_LINES,
  leadEditBoundsOf,
  type LeadEditBounds,
  type LeadEditRefusalCode,
} from './leadEditBoundsOf';

export {
  AUTO_EDIT_SHAPE,
  parseLeadEditSpec,
  type LeadEditPart,
  type LeadEditSpec,
} from './leadEditSpec';

export {
  RUN_LEDGER_HEADER,
  runLedgerOf,
  type RunLedgerDone,
  type RunLedgerRefusal,
  type RunLedgerStep,
  type RunLedgerStepState,
} from './runLedger';

export {
  LEAD_PLAN_ID_PATTERN,
  LEAD_PLAN_STEPS_MAX,
  applyLeadPlanPatch,
  isLeadPlanOnlyDrops,
  isLeadPlanOwner,
  leadPlanOwnerIdOf,
  leadPlanCreateRefusal,
  leadPlanIdsOf,
  type LeadPlan,
  type LeadPlanChange,
  type LeadPlanDropped,
  type LeadPlanOp,
  type LeadPlanPatchOutcome,
  type LeadPlanStep,
} from './leadPlan';

export type { LeadPlanBlock, LeadPlanBlockOutcome } from './leadPlanBlock';

export {
  LEAD_PLAN_CREATE_SHAPE,
  LEAD_PLAN_NONE_TEXT,
  LEAD_PLAN_PATCH_SHAPE,
  leadPlanApproachOf,
  leadPlanChangeLineOf,
  leadPlanDroppedOf,
  leadPlanMarkdownOf,
  leadPlanSectionOf,
  type LeadPlanAgent,
} from './leadPlanText';

export {
  AUTO_RESULTS_HEADING,
  buildDeliveryParts,
  buildDeliveryText,
  type BuildDeliveryParams,
  type DeliveryRow,
  USER_MESSAGES_HEADER,
  type WaitingReturn,
} from './delivery';

export { userMessagesOfDelivery } from './userMessagesOfDelivery';

export { joinDeliveryParts, type LeadDeliveryPart } from './leadDeliveryPart';

export { leadExchangesBlockOf, type LeadExchange } from './leadExchangesBlockOf';

export {
  describeMounts,
  isUsableMount,
  mountRefusalOf,
  pickAutoMount,
  primaryMountIdOf,
  type MountPickOutcome,
  type MountPickRefusalCode,
  type PickMountParams,
  type PickableMount,
} from './mountPick';

export { buildMountsLine } from './mountsLine';
export { folderPlaceIdOf, type FolderPlaceId } from './folderPlaceId';
export { isFolderPlace } from './isFolderPlace';
export { projectIdOfPlace } from './projectIdOfPlace';
export { folderHasNoBranchesLineOf } from './folderHasNoBranchesLineOf';
export {
  isPullRequestLive,
  openPullRequestLineOf,
  type KnownPullRequest,
  type MountPullRequestFact,
} from './openPullRequestLine';
export { userAsksBlockOf } from './userAsksBlockOf';
export { parseMountSpec, type MountSpec } from './mountSpec';

export {
  ADOPTION_DEFAULT_INSTRUCTION,
  ADOPTION_REFUSAL_TEXT,
  adoptionRoleOf,
  buildAdoptedResult,
  composeAdoptionKickoff,
  diagnoseAdoption,
  isAdoptableKind,
  type AdoptedResultParams,
  type AdoptionArtifactRef,
  type AdoptionKickoffParams,
  type AdoptionRefusalCode,
  type AdoptionSnapshot,
} from './adoption';

export {
  AUTO_DELEGATION_ROLES,
  AUTO_REVIEW_FLOOR_LINES,
  AUTO_WRITER_ROLES,
  autoJobOf,
  autoRoleArtifactOf,
  autoRoleWhenOf,
  isAutoWriterRole,
  nearestAutoDelegationRole,
  parseAutoDelegationRole,
  type AutoArtifactKind as AutoRoleArtifactKind,
  type AutoDelegationRole,
  type AutoWriterRole,
} from './roles';
export {
  AUTO_JOBS,
  AUTO_MARKER_LINES,
  AUTO_PERMISSION_SETS,
  AUTO_SET_MARKERS,
  JOBS,
  autoJobOfName,
  canJobEmitMarker,
  markersOfJob,
  type AutoJobName,
  type AutoJobTier,
  type AutoMarkerKind,
  type AutoPermissionSet,
} from './jobs';
export { FILE_KINDS, kindOf, type FileKind } from './fileKind';
export {
  JOB_KINDS,
  OWNER_JOBS,
  scopeActionOf,
  scopeVerdictOf,
  type OutsidePath,
  type ScopeAction,
  type ScopeVerdict,
} from './jobScope';
export { childAskCallOf, childAskVerdictOf, isSecretPath } from './childAskVerdictOf';
export {
  AUTO_DEPENDENCIES_RULE,
  jobBriefOf,
  jobDoneWhenOf,
  jobExpectedOf,
  jobsMenuOf,
} from './jobBrief';

export {
  AUTO_HOST_ACTIONS_MAX,
  hostActionKeyOf,
  hostActionLabelOf,
  hostActionMarkerOf,
  hostActionsLeftOutOf,
  hostActionsOf,
  type HostAction,
  type HostActionOutcome,
} from './hostActions';
export { isHostBranchName } from './isHostBranchName';
export {
  AUTO_CAPABILITIES,
  AUTO_SET_CAPABILITIES,
  jobCapabilitiesOf,
  roleHasCapability,
  rolesWithCapabilityOf,
  type AutoCapability,
} from './roleCapabilities';
export type { RoleToolFlags } from './roleToolFlags';
export {
  closingAfterNudge,
  composeCloseNudgeKickoff,
  isCloseNudgeDue,
  missedClosingOf,
} from './closeNudge';
export { composeFailoverKickoff } from './composeFailoverKickoff';
export {
  failoverCauseOf,
  failoverClassOf,
  failoverVerdictOf,
  MAX_PROVIDER_MOVES,
  MODEL_REFUSAL,
  PROVIDER_FAILOVER_CLASSES,
  type FailoverCause,
  type FailoverVerdict,
} from './failover';
export { AUTO_WITHDRAWN_REASON } from './AUTO_WITHDRAWN_REASON';

export {
  deviatedGuide,
  followedGuide,
  guideGateOf,
  heldGuide,
  parseGuideRecord,
  serializeGuideRecord,
  startGuideRecord,
  type GuideChange,
  type GuideChoice,
  type GuideCheck,
  type GuideDeviation,
  type GuideGate,
  type GuideRecord,
  type GuideStep,
} from './guideSpec';
export { carriedRequestOf } from './carriedRequestOf';
export { answersGivenBlockOf } from './answersGivenBlockOf';
export { filesChangedBlockOf } from './filesChangedBlockOf';
export { reportsBlockOf } from './reportsBlockOf';
