import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiffHunk, FileDiff } from '@goodboy/types';
import { worktreeDiffBody } from '../../../worktree/worktreeDiffBody';
import type {
  DiffBodies,
  DiffBodyState,
  DiffBodyTarget,
  DiffPatchRead,
} from '../../components/DiffView/types';
import { fileContentsOf, type FileContentOf } from '../../lib/fileContentsOf';
import { changedPathsOf } from '../../lib/changedPathsOf';
import { parseDiffAsync } from '../../lib/parseDiffAsync';

type Params = {
  readonly baseFiles: ReadonlyArray<FileDiff>;
  readonly isLazy: boolean;
  readonly worktreePath: string | null;
  readonly baseBranch: string | null;
  readonly sourceKey: string;
  readonly patch: string;
  readonly patchRead: DiffPatchRead;
};

type Body =
  | {
      readonly kind: 'loaded';
      readonly hunks: ReadonlyArray<DiffHunk>;
      readonly content: string | null;
    }
  | { readonly kind: 'failed' };

type Merged = {
  readonly base: FileDiff;
  readonly hunks: ReadonlyArray<DiffHunk>;
  readonly file: FileDiff;
};

export type DiffBodiesState = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly bodies: DiffBodies | null;
  readonly contentOf: FileContentOf;
};

const NOTHING_LOADED: ReadonlyMap<string, Body> = new Map();

export const useDiffBodies = ({
  baseFiles,
  isLazy,
  worktreePath,
  baseBranch,
  sourceKey,
  patch,
  patchRead,
}: Params): DiffBodiesState => {
  const [bodyMap, setBodyMap] = useState<ReadonlyMap<string, Body>>(NOTHING_LOADED);
  const generationRef = useRef(0);
  const requestedRef = useRef(new Set<string>());
  const lastSourceRef = useRef<string | null>(null);
  const mergedRef = useRef(new Map<string, Merged>());
  const baseFilesRef = useRef(baseFiles);
  baseFilesRef.current = baseFiles;
  const bodyMapRef = useRef(bodyMap);
  bodyMapRef.current = bodyMap;
  const lastPatchRef = useRef(patch);
  const requestRef = useRef<(target: DiffBodyTarget) => void>(() => undefined);

  useEffect(() => {
    generationRef.current += 1;
    requestedRef.current = new Set();
    const isNewSource = lastSourceRef.current !== sourceKey || !isLazy;
    lastSourceRef.current = sourceKey;
    const changed = changedPathsOf({ previous: lastPatchRef.current, next: patch });
    lastPatchRef.current = patch;
    if (isNewSource) {
      setBodyMap(NOTHING_LOADED);
      mergedRef.current = new Map();
      return;
    }
    const present = new Set(baseFiles.map((file) => file.path));
    const stale = Array.from(bodyMapRef.current.entries()).filter(
      ([path]) => changed.has(path) || !present.has(path),
    );
    setBodyMap((previous) => {
      const next = new Map(previous);
      stale.forEach(([path, body]) => {
        if (!present.has(path) || body.kind === 'failed') {
          next.delete(path);
        }
      });
      return next;
    });
    stale.forEach(([path, body]) => {
      if (present.has(path) && body.kind === 'loaded') {
        requestRef.current({ path });
      }
    });
  }, [baseFiles, isLazy, sourceKey, patch]);

  const request = useCallback(
    ({ path }: DiffBodyTarget) => {
      const entry = baseFilesRef.current.find((file) => file.path === path);
      if (!isLazy || worktreePath === null || entry === undefined || entry.binary) {
        return;
      }
      if (requestedRef.current.has(path)) {
        return;
      }
      requestedRef.current.add(path);
      const stamp = generationRef.current;
      worktreeDiffBody({ worktreePath, baseBranch, path, oldPath: entry.oldPath ?? null })
        .then(async (raw) => ({ raw, parsed: await parseDiffAsync({ raw }) }))
        .then(({ raw, parsed }) => {
          if (generationRef.current !== stamp) {
            return;
          }
          const parsedFile = parsed.find((file) => file.path === path) ?? parsed[0];
          setBodyMap((previous) =>
            new Map(previous).set(path, {
              kind: 'loaded',
              hunks: parsedFile?.hunks ?? [],
              content: fileContentsOf({ patch: raw })({ path }),
            }),
          );
        })
        .catch(() => {
          if (generationRef.current !== stamp) {
            return;
          }
          setBodyMap((previous) =>
            previous.get(path)?.kind === 'loaded'
              ? previous
              : new Map(previous).set(path, { kind: 'failed' }),
          );
        });
    },
    [baseBranch, isLazy, worktreePath],
  );

  requestRef.current = request;

  const retry = useCallback(
    ({ path }: DiffBodyTarget) => {
      requestedRef.current.delete(path);
      setBodyMap((previous) => {
        const next = new Map(previous);
        next.delete(path);
        return next;
      });
      request({ path });
    },
    [request],
  );

  const binaryPaths = useMemo(
    () => new Set(baseFiles.filter((file) => file.binary).map((file) => file.path)),
    [baseFiles],
  );

  const bodies = useMemo<DiffBodies | null>(() => {
    if (!isLazy) {
      return null;
    }
    const stateOf = ({ path }: DiffBodyTarget): DiffBodyState => {
      if (binaryPaths.has(path)) {
        return 'loaded';
      }
      const body = bodyMap.get(path);
      return body === undefined ? 'pending' : body.kind;
    };
    return {
      wholePatch: patchRead === 'read' ? patch : null,
      patchRead,
      stateOf,
      request,
      retry,
    };
  }, [binaryPaths, bodyMap, isLazy, patchRead, patch, request, retry]);

  const contentOf = useCallback<FileContentOf>(
    ({ path }) => {
      const body = bodyMap.get(path);
      return body?.kind === 'loaded' ? body.content : null;
    },
    [bodyMap],
  );

  const files = useMemo(() => {
    if (!isLazy) {
      return baseFiles;
    }
    return baseFiles.map((base) => {
      const body = bodyMap.get(base.path);
      if (body === undefined || body.kind !== 'loaded') {
        return base;
      }
      const cached = mergedRef.current.get(base.path);
      if (cached !== undefined && cached.base === base && cached.hunks === body.hunks) {
        return cached.file;
      }
      const file: FileDiff = { ...base, hunks: body.hunks };
      mergedRef.current.set(base.path, { base, hunks: body.hunks, file });
      return file;
    });
  }, [baseFiles, bodyMap, isLazy]);

  return { files, bodies, contentOf };
};
