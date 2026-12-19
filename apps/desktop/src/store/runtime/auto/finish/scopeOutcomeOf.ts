import {
  autoJobOf,
  kindOf,
  scopeActionOf,
  scopeVerdictOf,
  type AutoDelegationRole,
  type AutoJobName,
  type MountSnapshot,
  type OutsidePath,
  type ResultSetAside,
} from '@goodboy/core/auto';
import type { AgentVerbContext } from '../verbContext';

type ScopeParams = {
  readonly ctx: AgentVerbContext;
  readonly worktreePath: string;
  readonly role: AutoDelegationRole;
  readonly baseline: MountSnapshot | null;
  readonly changedPaths: ReadonlyArray<string> | null;
};

export type ScopeOutcome = Readonly<{
  setAside: ResultSetAside | null;
  staysPaths: ReadonlyArray<string> | null;
  setAsidePaths: ReadonlyArray<string>;
  endHead: string | null;
}>;

type NoteParams = {
  readonly outside: ReadonlyArray<OutsidePath>;
  readonly owners: ReadonlyArray<AutoJobName>;
  readonly failure: string | null;
};

const handoverNoteOf = ({ outside, owners, failure }: NoteParams): string => {
  const count = outside.length;
  const files = `${count} file${count === 1 ? '' : 's'}`;
  const who = owners.map((owner) => `the ${owner} job`).join(' and ');
  if (failure !== null) {
    return `Changed ${files} outside its job. Goodboy could not put ${count === 1 ? 'it' : 'them'} back (${failure}), so ${count === 1 ? 'it stays' : 'they stay'} in the folder for ${who}.`;
  }
  return `Changed ${files} outside its job. Goodboy set ${count === 1 ? 'it' : 'them'} aside for ${who}.`;
};

const SET_ASIDE_COMMIT = 'chore: set aside changes outside the job';

export const scopeOutcomeOf = async ({
  ctx,
  worktreePath,
  role,
  baseline,
  changedPaths,
}: ScopeParams): Promise<ScopeOutcome> => {
  const untouched: ScopeOutcome = {
    setAside: null,
    staysPaths: changedPaths,
    setAsidePaths: [],
    endHead: null,
  };
  const job = autoJobOf({ role });
  const action = scopeActionOf({ job });
  if (action === 'none' || changedPaths === null || baseline === null) {
    return untouched;
  }
  const verdict = scopeVerdictOf({ job, changedPaths, kindOf });
  if (verdict.outside.length === 0) {
    return untouched;
  }
  const owners = [...new Set(verdict.outside.map((file) => file.owner))];
  if (action === 'note') {
    return {
      ...untouched,
      setAside: {
        paths: verdict.outside,
        isRestored: false,
        patch: null,
        handover: {
          jobs: owners,
          note: handoverNoteOf({ outside: verdict.outside, owners, failure: null }),
        },
      },
    };
  }
  const outcome = await ctx.ports.setAsidePaths({
    worktreePath,
    base: baseline.head,
    paths: verdict.outside.map((file) => file.path),
    message: SET_ASIDE_COMMIT,
  });
  if (outcome.kind === 'failed') {
    return {
      ...untouched,
      setAside: {
        paths: verdict.outside,
        isRestored: false,
        patch: null,
        handover: {
          jobs: owners,
          note: handoverNoteOf({ outside: verdict.outside, owners, failure: outcome.message }),
        },
      },
    };
  }
  return {
    setAside: {
      paths: verdict.outside,
      isRestored: true,
      patch: outcome.patch,
      handover: {
        jobs: owners,
        note: handoverNoteOf({ outside: verdict.outside, owners, failure: null }),
      },
    },
    staysPaths: verdict.inside,
    setAsidePaths: verdict.outside.map((file) => file.path),
    endHead: outcome.head,
  };
};
