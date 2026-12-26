import { useCallback, useEffect, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { subscribeWorktreeFiles } from '../../../../shared/lib/worktreeFiles/subscribeWorktreeFiles';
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
  readonly writer: string | null;
  readonly canCommit: boolean;
  readonly problem: string | null;
  readonly refusal: string | null;
  readonly setMessage: (params: TextParams) => void;
  readonly toggle: (params: PathParams) => void;
  readonly toggleAll: (params: AllParams) => void;
  readonly commit: () => void;
  readonly readAgain: () => void;
};

type NoteParams = {
  readonly file: UncommittedFile;
  readonly base: string | null;
  readonly isNew: boolean;
};

const CHANGED_NOTE = 'Something changed these files. The list is new. Nothing was committed.';

const noteOf = ({ file, base, isNew }: NoteParams): string | null => {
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
  const writer = useAppStore((s) => folderWriterOf({ state: s, sessionId, mountId }));
  const [list, setList] = useState<UncommittedFiles | null>(null);
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [late, setLate] = useState<ReadonlySet<string>>(new Set());
  const [typed, setTyped] = useState<string | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const listRef = useRef<UncommittedFiles | null>(null);
  const latestRead = useRef(0);

  const read = useCallback(async (): Promise<void> => {
    latestRead.current += 1;
    const own = latestRead.current;
    try {
      const next = await uncommittedFiles({ worktreePath });
      if (own !== latestRead.current) {
        return;
      }
      const before = listRef.current;
      if (before !== null) {
        const known = new Set(before.files.map((file) => file.path));
        const arrived = next.files.map((file) => file.path).filter((path) => !known.has(path));
        if (arrived.length > 0) {
          setUnticked((paths) => new Set([...paths, ...arrived]));
          setLate((paths) => new Set([...paths, ...arrived]));
        }
      }
      listRef.current = next;
      setList(next);
    } catch (error: unknown) {
      if (own === latestRead.current) {
        setProblem(formatError(error));
      }
    }
  }, [worktreePath]);

  useEffect(() => {
    void read();
    return subscribeWorktreeFiles({ worktreePath, listener: () => void read() });
  }, [read, worktreePath]);

  const files = list?.files ?? EMPTY_ARRAY;
  const ticked = files.filter((file) => !unticked.has(file.path));
  const message = typed ?? commitMessageOf({ files: ticked, restored });
  const canCommit =
    list !== null &&
    list.branch !== null &&
    ticked.length > 0 &&
    message.trim() !== '' &&
    !isCommitting &&
    writer === null;

  const commit = (): void => {
    if (!canCommit || list.branch === null) {
      return;
    }
    setIsCommitting(true);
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
      note: noteOf({
        file,
        base: restoredFromOf({ file, restored }),
        isNew: late.has(file.path),
      }),
    })),
    tickedCount: ticked.length,
    message,
    isReading: list === null && problem === null,
    isCommitting,
    writer,
    canCommit,
    problem,
    refusal,
    setMessage: ({ text }) => setTyped(text),
    toggle: ({ path }) =>
      setUnticked((paths) =>
        paths.has(path)
          ? new Set([...paths].filter((entry) => entry !== path))
          : new Set([...paths, path]),
      ),
    toggleAll: ({ isTicked }) =>
      setUnticked(isTicked ? new Set() : new Set(files.map((file) => file.path))),
    commit,
    readAgain: () => {
      setProblem(null);
      void read();
    },
  };
};
