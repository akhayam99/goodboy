import { useCallback, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { formatError } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { subscribeWorktreeFiles } from '../../../../shared/lib/worktreeFiles/subscribeWorktreeFiles';
import type { FolderWriter } from '../../../../store/slices/folder-writes/folderWriter';
import { folderWriterOf } from '../../../branch/folderWriterOf';
import {
  uncommittedFiles,
  type UncommittedFile,
  type UncommittedFiles,
} from '../../../worktree/uncommittedFiles';
import { commitMessageOf, restoredFromOf } from '../../lib/commitMessageOf';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly worktreePath: string;
};

type PathParams = {
  readonly path: string;
};

type TextParams = {
  readonly text: string;
};

type AllParams = {
  readonly isTicked: boolean;
};

export type CommitRow = {
  readonly path: string;
  readonly isTicked: boolean;
  readonly note: string | null;
};

export type CommitPanelState = {
  readonly branch: string | null;
  readonly rows: ReadonlyArray<CommitRow>;
  readonly tickedCount: number;
  readonly message: string;
  readonly isReading: boolean;
  readonly isCommitting: boolean;
  readonly writer: FolderWriter | null;
  readonly forgetWriter: () => void;
  readonly canCommit: boolean;
  readonly problem: string | null;
  readonly refusal: string | null;
  readonly setMessage: (params: TextParams) => void;
  readonly toggle: (params: PathParams) => void;
  readonly toggleAll: (params: AllParams) => void;
  readonly commit: () => void;
};

type NoteParams = {
  readonly file: UncommittedFile;
  readonly base: string | null;
  readonly isNew: boolean;
};

const CHANGED_NOTE = 'Nothing was committed: a file changed meanwhile.';

const fileNoteOf = ({ file, base, isNew }: NoteParams): string | null => {
  if (base !== null) {
    return `back to the version of ${base}`;
  }
  if (isNew) {
    return 'changed after you opened this';
  }
  if (file.content === null) {
    return 'deleted';
  }
  return file.isUntracked ? 'new' : null;
};

export const useCommitPanel = ({ sessionId, mountId, worktreePath }: Params): CommitPanelState => {
  const commitMountFiles = useAppStore((s) => s.commitMountFiles);
  const restored = useAppStore((s) => s.mountRestoredFiles[mountId] ?? EMPTY_ARRAY);
  const atWork = useAppStore(useShallow((s) => folderWriterOf({ state: s, sessionId, mountId })));
  const [refusedBy, setRefusedBy] = useState<FolderWriter | null>(null);
  const writer = atWork ?? refusedBy;
  const [list, setList] = useState<UncommittedFiles | null>(null);
  const draft = useAppStore((s) => s.commitDraft);
  const amendCommitDraft = useAppStore((s) => s.amendCommitDraft);
  const [isCommitting, setIsCommitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const latestRead = useRef(0);

  const read = useCallback(async (): Promise<void> => {
    latestRead.current += 1;
    const own = latestRead.current;
    try {
      const next = await uncommittedFiles({ worktreePath });
      if (own !== latestRead.current) {
        return;
      }
      const paths = next.files.map((file) => file.path);
      const { knownPaths, unticked, late } = useAppStore.getState().commitDraft;
      const arrived = knownPaths === null ? [] : paths.filter((path) => !knownPaths.includes(path));
      amendCommitDraft({
        knownPaths: [...new Set([...(knownPaths ?? []), ...paths])],
        ...(arrived.length > 0 && {
          unticked: [...unticked, ...arrived],
          late: [...late, ...arrived],
        }),
      });
      setList(next);
    } catch (error: unknown) {
      if (own === latestRead.current) {
        setProblem(formatError(error));
      }
    }
  }, [amendCommitDraft, worktreePath]);

  useEffect(() => {
    void read();
    return subscribeWorktreeFiles({ worktreePath, listener: () => void read() });
  }, [read, worktreePath]);

  const files = list?.files ?? EMPTY_ARRAY;
  const unticked = new Set(draft.unticked);
  const ticked = files.filter((file) => !unticked.has(file.path));
  const message = draft.message ?? commitMessageOf({ files: ticked, restored });
  const canCommit =
    list !== null &&
    list.branch !== null &&
    ticked.length > 0 &&
    message.trim() !== '' &&
    !isCommitting &&
    atWork === null;

  const commit = (): void => {
    if (!canCommit || list.branch === null) {
      return;
    }
    setIsCommitting(true);
    setRefusedBy(null);
    setProblem(null);
    setRefusal(null);
    const { branch, head } = list;
    commitMountFiles({
      ...{ sessionId, mountId, worktreePath, branch, head, message },
      files: ticked,
    })
      .then(async (result) => {
        if (result.kind === 'refused') {
          setRefusal(result.output);
          return;
        }
        if (result.kind === 'committed') {
          return;
        }
        if (result.kind === 'blocked') {
          setRefusedBy(result.writer ?? null);
        }
        setProblem(result.kind === 'changed' ? CHANGED_NOTE : result.reason);
        await read();
      })
      .catch((error: unknown) => setProblem(formatError(error)))
      .finally(() => setIsCommitting(false));
  };

  return {
    branch: list?.branch ?? null,
    rows: files.map((file) => ({
      path: file.path,
      isTicked: !unticked.has(file.path),
      note: fileNoteOf({
        file,
        base: restoredFromOf({ file, restored }),
        isNew: draft.late.includes(file.path),
      }),
    })),
    tickedCount: ticked.length,
    message,
    isReading: list === null && problem === null,
    isCommitting,
    writer,
    forgetWriter: () => {
      setRefusedBy(null);
      setProblem(null);
    },
    canCommit,
    problem,
    refusal,
    setMessage: ({ text }) => amendCommitDraft({ message: text }),
    toggle: ({ path }) =>
      amendCommitDraft({
        unticked: unticked.has(path)
          ? draft.unticked.filter((entry) => entry !== path)
          : [...draft.unticked, path],
      }),
    toggleAll: ({ isTicked }) =>
      amendCommitDraft({ unticked: isTicked ? [] : files.map((file) => file.path) }),
    commit,
  };
};
