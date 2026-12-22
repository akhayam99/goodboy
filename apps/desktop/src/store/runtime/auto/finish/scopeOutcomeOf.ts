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

type ScopeParams = {
  readonly role: AutoDelegationRole;
  readonly baseline: MountSnapshot | null;
  readonly changedPaths: ReadonlyArray<string> | null;
};

type NoteParams = {
  readonly outside: ReadonlyArray<OutsidePath>;
  readonly owners: ReadonlyArray<AutoJobName>;
};

const handoverNoteOf = ({ outside, owners }: NoteParams): string => {
  const count = outside.length;
  const files = `${count} file${count === 1 ? '' : 's'}`;
  const who = owners.map((owner) => `the ${owner} job`).join(' and ');
  return `Changed ${files} outside its job. Goodboy set ${count === 1 ? 'it' : 'them'} aside for ${who}.`;
};

export const scopeOutcomeOf = ({
  role,
  baseline,
  changedPaths,
}: ScopeParams): ResultSetAside | null => {
  const job = autoJobOf({ role });
  if (scopeActionOf({ job }) === 'none' || changedPaths === null || baseline === null) {
    return null;
  }
  const verdict = scopeVerdictOf({ job, changedPaths, kindOf });
  if (verdict.outside.length === 0) {
    return null;
  }
  const owners = [...new Set(verdict.outside.map((file) => file.owner))];
  return {
    paths: verdict.outside,
    isRestored: false,
    patch: null,
    handover: {
      jobs: owners,
      note: handoverNoteOf({ outside: verdict.outside, owners }),
    },
  };
};
