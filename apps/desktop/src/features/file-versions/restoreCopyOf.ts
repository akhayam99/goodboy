import type { RestoreOutcome, RestoreTarget } from './useChangesRestore';

type Params = Readonly<{ outcome: RestoreOutcome }>;

type ListParams = Readonly<{ paths: ReadonlyArray<string> }>;

type TargetParams = Readonly<{ target: RestoreTarget }>;

type AskParams = TargetParams &
  Readonly<{ changedSince: ReadonlyArray<string>; otherWriters: ReadonlyArray<string> }>;

type PartialParams = TargetParams &
  Readonly<{ left: ReadonlyArray<string>; restoredCount: number }>;

type WritersParams = Readonly<{ names: ReadonlyArray<string>; turnNumber: number | null }>;

export type RestoreCopy = Readonly<{
  title: string;
  body: string;
  confirm: string;
}>;

const NAMED_PATHS = 3;

const listOf = ({ paths }: ListParams): string => {
  if (paths.length <= 1) {
    return paths[0] ?? 'A file';
  }
  if (paths.length > NAMED_PATHS) {
    return `${paths.slice(0, NAMED_PATHS - 1).join(', ')} and ${paths.length - NAMED_PATHS + 1} more files`;
  }
  return `${paths.slice(0, -1).join(', ')} and ${paths.at(-1) ?? ''}`;
};

const writersLineOf = ({ names, turnNumber }: WritersParams): string => {
  if (names.length === 0) {
    return '';
  }
  const who =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return turnNumber === null
    ? `${who} wrote there since. `
    : `${who} wrote there after reply ${turnNumber}. `;
};

const askOf = ({ target, changedSince, otherWriters }: AskParams): RestoreCopy => {
  const writers = writersLineOf({
    names: otherWriters,
    turnNumber: target.scope === 'turn' || target.scope === 'file' ? target.turnNumber : null,
  });
  if (target.scope === 'turn') {
    return {
      title: `${listOf({ paths: changedSince })} changed after reply ${target.turnNumber}.`,
      body: `${writers}Your current text is saved as a version before the reply goes back.`,
      confirm: 'Restore anyway',
    };
  }
  if (target.scope === 'undo') {
    return {
      title: `${listOf({ paths: changedSince })} changed after the restore.`,
      body: `${writers}Your current text is saved as a version before the undo.`,
      confirm: 'Undo anyway',
    };
  }
  if (target.isNewFile) {
    return {
      title: `${target.subject} changed after this reply.`,
      body: `${writers}Removing it saves its current text as a version first.`,
      confirm: 'Remove anyway',
    };
  }
  return {
    title: `${target.subject} changed after this reply.`,
    body: `${writers}Your current text is saved as a version before it goes back.`,
    confirm: 'Restore anyway',
  };
};

const doneOf = ({ target }: TargetParams): RestoreCopy => {
  if (target.scope === 'turn') {
    return {
      title: `Restored reply ${target.turnNumber}.`,
      body: 'What its files had a moment ago is saved as a version too.',
      confirm: '',
    };
  }
  if (target.isNewFile) {
    return {
      title: `Removed ${target.subject}.`,
      body: 'It is saved as a version, so Undo restore puts it back.',
      confirm: '',
    };
  }
  return {
    title: `Restored ${target.subject} to before reply ${target.turnNumber}.`,
    body: 'The text it had a moment ago is saved as a version too.',
    confirm: '',
  };
};

const nothingOf = ({ target }: TargetParams): RestoreCopy => ({
  title: 'Nothing to restore.',
  body:
    target.scope === 'turn'
      ? `Every file of reply ${target.turnNumber} already matches how it was before it.`
      : `${target.subject} already matches how it was before reply ${target.turnNumber}.`,
  confirm: '',
});

const failedTitleOf = ({ target }: TargetParams): string => {
  if (target.scope === 'turn') {
    return `Couldn't restore reply ${target.turnNumber}`;
  }
  if (target.scope === 'undo') {
    return `Couldn't undo the restore of ${target.subject}`;
  }
  return `Couldn't ${target.isNewFile ? 'remove' : 'restore'} ${target.subject}`;
};

const failedOf = ({ target }: TargetParams): RestoreCopy => ({
  title: failedTitleOf({ target }),
  body:
    target.scope === 'turn'
      ? 'Files restored before the error read Restored in the list.'
      : 'The file is as it was.',
  confirm: '',
});

const leftLineOf = ({ paths }: ListParams): string =>
  paths.length === 1
    ? `${listOf({ paths })} wasn't touched: its folder is a link now.`
    : `${listOf({ paths })} weren't touched: their folder is a link now.`;

const partialOf = ({ target, left, restoredCount }: PartialParams): RestoreCopy => {
  const count = `${restoredCount} of ${restoredCount + left.length} files`;
  return {
    title: target.scope === 'undo' ? `Undid the restore of ${count}` : `Restored ${count}`,
    body: leftLineOf({ paths: left }),
    confirm: '',
  };
};

export const restoreCopyOf = ({ outcome }: Params): RestoreCopy => {
  switch (outcome.kind) {
    case 'ask':
      return askOf({
        target: outcome.target,
        changedSince: outcome.changedSince,
        otherWriters: outcome.otherWriters,
      });
    case 'done':
      return doneOf({ target: outcome.target });
    case 'partial':
      return partialOf({
        target: outcome.target,
        left: outcome.left,
        restoredCount: outcome.restoredCount,
      });
    case 'left':
      return {
        title: failedTitleOf({ target: outcome.target }),
        body: leftLineOf({ paths: outcome.left }),
        confirm: '',
      };
    case 'nothing':
      return nothingOf({ target: outcome.target });
    case 'failed':
      return failedOf({ target: outcome.target });
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
};
