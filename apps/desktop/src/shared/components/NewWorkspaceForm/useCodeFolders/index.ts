import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { CodeFolderSearch, FoundRepository } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { findCodeFolders } from '../../../lib/findCodeFolders';
import { homeFolder } from '../../../lib/homeFolder';
import type { CodeChoice } from '../codeChoice';
import { codeChoicesOf } from '../codeChoicesOf';
import { lookedInLineOf } from '../lookedInLineOf';

type Params = {
  readonly isEnabled: boolean;
  readonly ignoredWorkspaceId?: string | null;
};

type PathParams = {
  readonly path: string;
};

type Answer = {
  readonly search: CodeFolderSearch;
  readonly home: string | null;
};

export type CodeFolders = {
  readonly isLooking: boolean;
  readonly choices: ReadonlyArray<CodeChoice>;
  readonly marked: CodeChoice | null;
  readonly kept: ReadonlyArray<FoundRepository>;
  readonly leftOut: ReadonlySet<string>;
  readonly line: string;
  readonly mark: (params: PathParams) => void;
  readonly toggle: (params: PathParams) => void;
};

const NOTHING_FOUND: Answer = {
  search: { lookedIn: [], folders: [], cut: null },
  home: null,
};

const NOTHING_LEFT_OUT: ReadonlySet<string> = new Set();

export const useCodeFolders = ({ isEnabled, ignoredWorkspaceId = null }: Params): CodeFolders => {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [markedPath, setMarkedPath] = useState<string | null>(null);
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(NOTHING_LEFT_OUT);
  const taken = useAppStore(
    useShallow((state) =>
      state.projects
        .filter((project) => project.workspaceId !== ignoredWorkspaceId)
        .map((project) => project.rootPath),
    ),
  );

  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    let isDisposed = false;
    void Promise.all([findCodeFolders(), homeFolder()])
      .then(([search, home]) => ({ search, home }))
      .catch(() => NOTHING_FOUND)
      .then((next) => {
        if (!isDisposed) {
          setAnswer(next);
        }
      });
    return () => {
      isDisposed = true;
    };
  }, [isEnabled]);

  const choices = useMemo(
    () => (answer === null ? [] : codeChoicesOf({ ...answer, takenPaths: new Set(taken) })),
    [answer, taken],
  );
  const marked = choices.find((choice) => choice.path === markedPath) ?? choices[0] ?? null;

  const mark = useCallback(({ path }: PathParams) => setMarkedPath(path), []);

  const toggle = useCallback(({ path }: PathParams) => {
    setLeftOut((current) => {
      const next = new Set(current);
      if (!next.delete(path)) {
        next.add(path);
      }
      return next;
    });
  }, []);

  return {
    isLooking: isEnabled && answer === null,
    choices,
    marked,
    kept: marked?.repositories.filter((repository) => !leftOut.has(repository.path)) ?? [],
    leftOut,
    line: answer === null ? '' : lookedInLineOf(answer),
    mark,
    toggle,
  };
};
