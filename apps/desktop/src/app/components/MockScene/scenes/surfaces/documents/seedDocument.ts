import {
  brandId,
  type AgentId,
  type ArtifactId,
  type PlanArtifact,
  type PlanId,
  type PlanWithCount,
  type ReportArtifact,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { sceneClock } from '../../../sceneClock';
import { REPORT_ARTIFACT_ID, SESSION, SESSION_ID, seedArtifactScene } from '../../artifactSeed';
import { seedShellChrome } from '../../shellChrome';
import { LONG_PLAN_BODY } from './longPlanBody';
import { LONG_REVIEW_BODY } from './longReviewBody';
import { WRITER_TABLE_BODY } from './writerTableBody';

export type DocumentSubject = 'table' | 'plan' | 'review' | 'summary' | 'change';

const clock = sceneClock({ anchor: '2026-09-14T16:40:00.000Z' });

const AT = clock.iso({ at: '2026-09-14T16:38:00.000Z' });

const PLAN_KEY = 'mock-document-plan';

const DOCUMENT_ID: Readonly<Record<DocumentSubject, ArtifactId>> = {
  table: brandId<ArtifactId>({ value: 'mock-document-table' }),
  plan: brandId<ArtifactId>({ value: PLAN_KEY }),
  review: brandId<ArtifactId>({ value: 'mock-document-review' }),
  summary: REPORT_ARTIFACT_ID,
  change: brandId<ArtifactId>({ value: 'mock-artifact-report-change' }),
};

const TABLE_REPORT: ReportArtifact = {
  id: DOCUMENT_ID.table,
  sessionId: SESSION_ID,
  agentId: brandId<AgentId>({ value: 'mock-artifact-agent-report' }),
  workflowRunId: null,
  kind: 'report',
  schemaVersion: 1,
  title: 'Retired and legacy ledger writers in payments-api',
  sourceFormat: 'markdown',
  sourceText: WRITER_TABLE_BODY,
  metadata: { reportType: 'report' },
  status: 'active',
  revision: 1,
  sourceTurnId: 'mock-document-turn',
  createdAt: AT,
  updatedAt: AT,
  openedAt: null,
};

const REVIEW_REPORT: ReportArtifact = {
  ...TABLE_REPORT,
  id: DOCUMENT_ID.review,
  title: 'Review of the duplicate credit fix',
  sourceText: LONG_REVIEW_BODY,
  metadata: { reportType: 'review' },
};

const PLAN: PlanWithCount = {
  id: brandId<PlanId>({ value: PLAN_KEY }),
  sessionId: SESSION_ID,
  agentId: brandId<AgentId>({ value: 'mock-artifact-agent-planner' }),
  title: 'Move every job to one ledger poster',
  bodyMd: LONG_PLAN_BODY,
  status: 'active',
  createdAt: AT,
  updatedAt: AT,
  consumptionCount: 0,
};

const PLAN_DOCUMENT: PlanArtifact = {
  id: DOCUMENT_ID.plan,
  sessionId: SESSION_ID,
  agentId: PLAN.agentId,
  workflowRunId: null,
  kind: 'plan',
  schemaVersion: 1,
  title: PLAN.title,
  sourceFormat: 'markdown',
  sourceText: PLAN.bodyMd,
  metadata: {},
  status: 'active',
  revision: 1,
  sourceTurnId: 'mock-document-turn-plan',
  createdAt: AT,
  updatedAt: AT,
  openedAt: null,
};

type Params = {
  readonly subject: DocumentSubject;
};

export const seedDocument = ({ subject }: Params): ArtifactId => {
  const artifactId = DOCUMENT_ID[subject];
  seedArtifactScene({ focusedArtifactId: artifactId });
  seedShellChrome({
    session: SESSION,
    siblings: [],
    branches: {},
    telemetryAt: SESSION.updatedAt,
    lens: 'plans',
  });
  useAppStore.setState((state) => ({
    sessionArtifacts: {
      ...state.sessionArtifacts,
      [SESSION_ID]: [
        ...(state.sessionArtifacts[SESSION_ID] ?? []),
        TABLE_REPORT,
        REVIEW_REPORT,
        PLAN_DOCUMENT,
      ],
    },
    sessionPlans: {
      ...state.sessionPlans,
      [SESSION_ID]: [...(state.sessionPlans[SESSION_ID] ?? []), PLAN],
    },
  }));
  return artifactId;
};
