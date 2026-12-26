import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { mountOnBranchOf } from '../../../../store/runtime/auto/mount/mountOnBranchOf';
import { isReportedError } from '../../../../store/slices/notifications/reportedError';
import { ObjectActionVerb } from '../../../actions/ObjectActionVerb';
import { NAMES } from '../../../../shared/utils/names';
import { DecisionAsk } from '../../../decisions/decisionSurfaces';
import { knownMountOf } from '../../chat/knownMountOf';
import { projectAnswerOf } from '../../chat/projectAnswerOf';
import type { ProjectAsk } from '../../chat/projectAskOf';
import type { ProjectCandidate } from '../../chat/projectCandidate';
import { ProjectPickList } from '../../chat/ProjectPickList';
import { useProjectCandidates } from '../../chat/hooks/useProjectCandidates';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly ask: ProjectAsk;
};

type RunParams = {
  readonly label: string;
  readonly work: () => Promise<void>;
};

type ReplyParams = {
  readonly content: string;
};

type PickParams = {
  readonly value: string | null;
};

const ANOTHER = 'another';
const ROWS_MAX = 8;
const SHORT = 'A project is needed';
const JUST_ANSWER = 'Answer without a project';

export const LeadProject = ({ id, sessionId, rootAgentId, ask }: Props) => {
  const projects = useAppStore((state) => state.projects);
  const sendTurn = useAppStore((state) => state.sendTurn);
  const ensureProjectMounted = useAppStore((state) => state.ensureProjectMounted);
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const [isAnotherOpen, setIsAnotherOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { inSession, others, workspaceId } = useProjectCandidates({ sessionId, query });

  const mountAsk = ask.mount;
  const known = isAnotherOpen
    ? null
    : knownMountOf({ candidates: projects, workspaceId, mount: mountAsk });
  const card = known === null ? null : known.card;
  const isListShown = isAnotherOpen || inSession.length === 0 || inSession.length > ROWS_MAX;
  const all = [...inSession, ...others];
  const picks = all.filter((candidate) => picked.includes(candidate.key));
  const answer = projectAnswerOf({ picks, roleNoun: ask.roleNoun });
  const isBusy = busy !== null;

  const toggle = ({ key }: Pick<ProjectCandidate, 'key'>) =>
    setPicked((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );

  const reply = async ({ content }: ReplyParams): Promise<void> => {
    await sendTurn({ sessionId, agentId: rootAgentId, content });
  };

  const run = async ({ label, work }: RunParams): Promise<void> => {
    if (isBusy) {
      return;
    }
    setBusy(label);
    setError(null);
    try {
      await work();
    } catch (cause) {
      if (!isReportedError(cause)) {
        setError(formatError(cause));
      }
    } finally {
      setBusy(null);
    }
  };

  const use = () =>
    run({
      label: answer.label,
      work: async () => {
        const message = answer.message;
        if (message === null) {
          return;
        }
        for (const pick of picks.filter((candidate) => !candidate.isMounted)) {
          setBusy(`Creating a branch for ${pick.name}`);
          await ensureProjectMounted({
            sessionId,
            projectId: pick.projectId,
            reason: `The Lead asked where the ${ask.roleNoun} should work`,
          });
        }
        await reply({ content: message });
      },
    });

  const mountKnown = () =>
    run({
      label: card?.busyLabel ?? 'Adding',
      work: async () => {
        if (card === null || mountAsk === null || known === null) {
          return;
        }
        await ensureProjectMounted({
          sessionId,
          projectId: known.project.id,
          reason: mountAsk.reason,
          ...(mountAsk.branch === null ? {} : { branch: mountAsk.branch }),
        });
        const landed = mountOnBranchOf({
          mounts: useAppStore.getState().sessionProjectMounts[sessionId] ?? [],
          projectId: known.project.id,
          branch: mountAsk.branch,
        });
        if (landed.kind === 'elsewhere') {
          throw new Error(
            `${known.project.name} is already added on branch ${landed.mount.branch}, not on ${mountAsk.branch ?? ''}.`,
          );
        }
        await reply({ content: card.message });
      },
    });

  const discard = (
    <ObjectActionVerb
      actionId="projectAsk.discard"
      target={{
        kind: 'projectAsk',
        facts: {
          isBusy,
          onDiscard: () =>
            void run({
              label: NAMES.decline,
              work: () => reply({ content: 'Discard that request. Start nothing.' }),
            }),
        },
      }}
    />
  );
  const answers = [
    {
      label: JUST_ANSWER,
      isNo: true,
      isDisabled: isBusy,
      onSelect: () =>
        void run({
          label: JUST_ANSWER,
          work: () => reply({ content: 'No project, just answer in the chat.' }),
        }),
    },
  ];

  if (card !== null) {
    return (
      <DecisionAsk
        id={id}
        asker="The Lead asks"
        question={`${card.label}?`}
        short={SHORT}
        detail={card.line}
        main={{ label: card.label, busyLabel: busy ?? card.busyLabel, isBusy, isDisabled: false }}
        quiet={[
          {
            label: 'Another project',
            isDisabled: isBusy,
            onSelect: () => setIsAnotherOpen(true),
          },
          ...answers,
        ]}
        menu={discard}
        isKeyAllowed
        error={error}
        onAnswer={() => void mountKnown()}
      />
    );
  }

  const [only] = picked;
  return (
    <DecisionAsk
      id={id}
      asker="The Lead asks"
      question={`Where should the ${ask.roleNoun} work?`}
      short={SHORT}
      {...(isListShown
        ? {}
        : {
            choices: [
              ...inSession.map((candidate) => ({
                value: candidate.key,
                label: candidate.name,
                detail: candidate.line,
              })),
              { value: ANOTHER, label: 'Another project' },
            ],
            picked: only ?? null,
            onPick: ({ value }: PickParams) => {
              if (value === ANOTHER) {
                setIsAnotherOpen(true);
                return;
              }
              setPicked(value === null ? [] : [value]);
            },
          })}
      main={{
        label: answer.label,
        busyLabel: busy ?? answer.label,
        isBusy,
        isDisabled: answer.message === null,
      }}
      quiet={answers}
      menu={discard}
      isKeyAllowed
      error={error}
      onAnswer={() => void use()}
    >
      {isListShown ? (
        <ProjectPickList
          shown={all}
          picked={picked}
          isDisabled={isBusy}
          hasInSession={inSession.length > 0}
          isSearchOpen
          query={query}
          onToggle={toggle}
          onQuery={setQuery}
        />
      ) : null}
    </DecisionAsk>
  );
};
