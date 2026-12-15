import type { EnvelopeVerdict } from '@goodboy/core/auto';
import type { AgentId } from '@goodboy/types';

export type AgentEventTone = 'ok' | 'bad' | 'warn' | 'neutral';

export type AgentEventKind =
  | 'changed_files'
  | 'verdict'
  | 'refused'
  | 'moved'
  | 'sent_back'
  | 'continued'
  | 'asked_you'
  | 'plan_written'
  | 'plan_approved'
  | 'report_written'
  | 'your_request';

export type AgentEventPart =
  | Readonly<{ kind: 'text'; text: string }>
  | Readonly<{
      kind: 'agent';
      noun: string;
      number: string | null;
      rowKey: string | null;
      agentId: AgentId | null;
    }>;

export type AgentEventDetail =
  | Readonly<{
      kind: 'changed_files';
      fileCount: number;
      totals: Readonly<{ files: number; added: number; removed: number }> | null;
      isPushed: boolean;
    }>
  | Readonly<{ kind: 'verdict'; verdict: EnvelopeVerdict }>
  | Readonly<{ kind: 'reason'; reason: string }>
  | Readonly<{ kind: 'moved'; from: string | null; to: string | null; reason: string | null }>
  | Readonly<{ kind: 'questions'; count: number }>
  | Readonly<{ kind: 'artifact'; title: string; revision: number | null }>
  | Readonly<{ kind: 'request'; text: string }>;

export type AgentEvent = Readonly<{
  key: string;
  kind: AgentEventKind;
  atMs: number;
  tone: AgentEventTone;
  requestIndex: number;
  subjectKey: string | null;
  subjectAgentId: AgentId | null;
  otherAgentIds: ReadonlyArray<AgentId>;
  parts: ReadonlyArray<AgentEventPart>;
  detail: AgentEventDetail | null;
}>;
