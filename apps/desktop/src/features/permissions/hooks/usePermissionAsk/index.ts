import { askReader } from '../../../../shared/platform/askReader';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { isFilePathTool } from '@goodboy/core/permissions';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { toAttachmentInputs, type PendingAttachment } from '../../../attachments/pendingAttachment';
import { isCutInput } from '../../../../store/slices/permissions/isCutInput';
import { onceLimitsOf } from '../../../../store/slices/permissions/onceLimitsOf';
import { READS_ONLY, onceRefusalOf } from '../../../../store/slices/permissions/onceRefusalOf';
import { shownToolModeOf } from '../../../../store/slices/permissions/shownToolModeOf';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { isReportedError } from '../../../../store/slices/notifications/reportedError';
import { useAskerNoun } from '../../../../store/hooks/useAskerNoun';
import { modeCopyOf } from '../../../../shared/copy/modeCopy';
import type { OpenPermissionAsk } from '../../openPermissionAsksOf';
import { permissionSubjectOf } from '../../permissionSubjectOf';
import { useSameAsks } from '../useSameAsks';
import { permissionAskTitleOf } from '../../permissionAskTitleOf';

type Params = {
  readonly item: OpenPermissionAsk;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
  readonly isWhole: boolean;
  readonly isSettling: boolean;
  readonly onAnswered: () => void;
};

type ScopeParams = {
  readonly scope: 'workspace' | 'global';
};

type ReasonParams = {
  readonly reason: string;
  readonly attachments?: ReadonlyArray<PendingAttachment>;
};

export type AskAction = 'allow' | 'alwaysAllow' | 'deny' | 'neverAllow';

const ALLOWS: ReadonlySet<AskAction> = new Set(['allow', 'alwaysAllow']);

type BusyParams = {
  readonly kind: AskAction;
  readonly action: () => Promise<unknown>;
};

type ResolvedLineParams = {
  readonly kind: AskAction;
  readonly subject: string;
};

const RESOLVED_VERB: Readonly<Record<AskAction, string>> = {
  allow: 'Allowed',
  alwaysAllow: 'Always allowed',
  deny: 'Denied',
  neverAllow: 'Never allowed',
};

const resolvedLineOf = ({ kind, subject }: ResolvedLineParams): string =>
  `${RESOLVED_VERB[kind]}: ${subject}`;

export const usePermissionAsk = ({
  item,
  sessionId,
  agentId,
  isWhole,
  isSettling,
  onAnswered,
}: Params) => {
  const [resolved, setResolved] = useState<AskAction | null>(null);
  const [pending, setPending] = useState<AskAction | null>(null);
  const isInFlight = useRef(false);
  const session = useAppStore((state) =>
    sessionId === null ? null : (sessionById(state.sessions, sessionId) ?? null),
  );
  const toolMode = useAppStore((state) =>
    sessionId === null ? null : shownToolModeOf({ state, sessionId }),
  );
  const askerNoun = useAskerNoun({ sessionId, agentId });
  const workspaceName = useAppStore(
    (state) => state.workspaces.find((w) => w.id === session?.workspaceId)?.name ?? null,
  );
  const allowAndContinue = useAppStore((state) => state.allowAndContinue);
  const allowWithRule = useAppStore((state) => state.allowWithRule);
  const neverAllowTool = useAppStore((state) => state.neverAllowTool);
  const denyWithReason = useAppStore((state) => state.denyWithReason);
  const reportError = useAppStore((state) => state.reportError);

  const allowRefusal = useAppStore((state) =>
    onceRefusalOf({ state, sessionId, agentId, toolName: item.toolName, input: item.input }),
  );

  const limits = useAppStore(
    useShallow((state) => onceLimitsOf({ state, sessionId, agentId, runId: item.runId })),
  );

  const rule = askReader().prefixRuleFor({ toolName: item.toolName, input: item.input });
  const place = workspaceName === null ? rule.label : `${rule.label} in ${workspaceName}`;
  const { toolUseId, toolName, runId } = item;
  const same = useSameAsks({ item, agentId });
  const askedSubject =
    permissionSubjectOf({ toolName, input: item.input })?.replace(/\s+/g, ' ') ?? rule.subject;

  const withBusy = async ({ kind, action }: BusyParams): Promise<void> => {
    if (isInFlight.current || (isSettling && ALLOWS.has(kind))) {
      return;
    }
    isInFlight.current = true;
    setPending(kind);
    try {
      await action();
      onAnswered();
      setResolved(kind);
    } catch (err) {
      if (!isReportedError(err)) {
        void reportError({
          recovery: CHECK_STATE,
          title: `Couldn't answer the ${toolName} request`,
          error: err,
          sessionId: sessionId ?? undefined,
        });
      }
    } finally {
      isInFlight.current = false;
      setPending(null);
    }
  };

  const canSaveRule = isWhole && !isCutInput({ input: item.input }) && allowRefusal !== READS_ONLY;

  const canAlwaysAllow = rule.isSavable && canSaveRule;
  const canAllowSession = canSaveRule && (rule.isSavable || rule.sessionPattern !== rule.pattern);

  const { allowLabel } = askReader().onceWordsOf({ toolName, input: item.input, limits });

  const target =
    sessionId === null || agentId === null
      ? null
      : { sessionId, agentId, toolUseId, toolName, runId };

  return {
    isBusy: pending !== null,
    isAllowHeld: pending !== null || isSettling,
    pending,
    isResolved: resolved !== null,
    resolvedLine:
      resolved === null ? null : resolvedLineOf({ kind: resolved, subject: askedSubject }),
    canAct: resolved === null && target !== null,
    canAllow: allowRefusal === null && isWhole,
    canAlwaysAllow,
    canAllowSession,
    canNeverAllow: rule.isDeniable,
    allowRefusal,
    askerNoun,
    title: permissionAskTitleOf({ asker: askerNoun ?? 'The agent', toolName }),
    modeLabel: toolMode === null ? null : modeCopyOf({ mode: toolMode }).label,
    allowLabel: same.length === 0 ? allowLabel : `Allow all ${same.length + 1}`,
    ruleLabel: rule.label,
    sessionLabel: rule.sessionLabel,
    alwaysAllowLabel: isFilePathTool({ toolName }) ? place : rule.label,
    neverLabel: `Never allow ${rule.subject} in this session`,
    allow: () => {
      if (target !== null && allowRefusal === null && isWhole) {
        void withBusy({
          kind: 'allow',
          action: async () => {
            for (const ask of [...same, item]) {
              await allowAndContinue({
                ...target,
                toolUseId: ask.toolUseId,
                toolName: ask.toolName,
                runId: ask.runId,
                input: ask.input,
              });
            }
          },
        });
      }
    },
    alwaysAllow: async ({ scope }: ScopeParams): Promise<void> => {
      if (target !== null && canAlwaysAllow) {
        await withBusy({
          kind: 'alwaysAllow',
          action: () => allowWithRule({ ...target, scope, pattern: rule.pattern }),
        });
      }
    },
    allowSession: () => {
      if (target !== null && canAllowSession) {
        void withBusy({
          kind: 'alwaysAllow',
          action: () =>
            allowWithRule({ ...target, scope: 'session', pattern: rule.sessionPattern }),
        });
      }
    },
    neverAllow: () => {
      if (target !== null) {
        void withBusy({
          kind: 'neverAllow',
          action: () => neverAllowTool({ ...target, pattern: rule.pattern }),
        });
      }
    },
    deny: ({ reason, attachments = [] }: ReasonParams) => {
      if (target !== null) {
        void withBusy({
          kind: 'deny',
          action: async () => {
            for (const ask of same) {
              await denyWithReason({
                ...target,
                toolUseId: ask.toolUseId,
                toolName: ask.toolName,
                runId: ask.runId,
                reason: '',
              });
            }
            await denyWithReason({
              ...target,
              reason,
              attachments: await toAttachmentInputs(attachments),
            });
          },
        });
      }
    },
  };
};
