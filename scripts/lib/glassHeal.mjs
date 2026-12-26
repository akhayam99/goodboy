const HEAL = `
(async () => {
  const { useAppStore } = await import('/src/store/index.ts');
  const { refreshWorktreeStatuses } = await import('/src/store/runtime/worktreeStatuses/cache.ts');
  const mounts = () => Object.values(useAppStore.getState().sessionProjectMounts).flat();
  const statusOf = (args) => {
    const mount = mounts().find((item) => item.worktreePath === args?.worktreePath);
    const branch = mount?.branch ?? null;
    return {
      branch,
      head: 'a1b2c3d4e5f6',
      headSubject: 'Credit each retried webhook once',
      upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
      mainDistance: { kind: 'known', ahead: 2, behind: 0 },
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
      upstream: branch === null ? null : 'origin/' + branch,
      inProgress: null,
    };
  };
  const paths = mounts().map((mount) => mount.worktreePath).filter((path) => path !== null);
  const internals = window.__TAURI_INTERNALS__;
  if (internals !== undefined) {
    const original = internals.invoke;
    const readStatus = async (args, options) => {
      const answer = await Promise.resolve(original('worktree_status', args, options)).catch(() => null);
      return answer == null ? statusOf(args) : answer;
    };
    internals.invoke = async (cmd, args, options) =>
      cmd === 'worktree_status' ? readStatus(args, options) : original(cmd, args, options);
  }
  if (internals === undefined && paths.length > 0) {
    const { mockSceneIpc } = await import('/src/app/components/MockScene/scenes/mockSceneIpc.ts');
    mockSceneIpc((cmd, args) => (cmd === 'worktree_status' ? statusOf(args) : undefined));
  }
  const now = new Date().toISOString();
  useAppStore.setState((state) => {
    const unread = mounts().filter(
      (mount) => state.mountGithub?.[mount.mountId] === undefined && state.mountRequests?.[mount.mountId] === undefined,
    );
    if (unread.length === 0) {
      return {};
    }
    const seeded = unread.map((mount) => [
      mount.mountId,
      {
        mountId: mount.mountId,
        projectId: mount.projectId,
        revision: 0,
        repository: null,
        host: null,
        branch: mount.branch ?? '',
        prs: [],
        links: [],
        pr: null,
        linkedIssues: [],
        fetchedAt: now,
        failedAt: null,
        loading: false,
        error: null,
        detail: null,
        detailFetchedAt: null,
        detailLoading: false,
        detailError: null,
      },
    ]);
    return { mountGithub: { ...Object.fromEntries(seeded), ...(state.mountGithub ?? {}) } };
  });
  useAppStore.setState((state) => {
    const unreadOf = (known, empty) =>
      Object.fromEntries(
        state.sessions.filter(({ id }) => known?.[id] === undefined).map(({ id }) => [id, empty]),
      );
    return {
      autoTreeViews: { ...unreadOf(state.autoTreeViews, []), ...(state.autoTreeViews ?? {}) },
      sessionTelemetry: { ...unreadOf(state.sessionTelemetry, []), ...(state.sessionTelemetry ?? {}) },
    };
  });
  if (paths.length > 0) {
    await refreshWorktreeStatuses({ worktreePaths: paths });
  }
  document.querySelectorAll('[data-read-retry] button').forEach((button) => button.click());
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return document.body.innerText.includes("Couldn't read");
})()
`;

const READ_ERROR_CHECK = `document.body.innerText.includes("Couldn't read")`;

export const healReads = async ({ send }) => {
  const healed = await send('Runtime.evaluate', {
    expression: HEAL,
    awaitPromise: true,
    returnByValue: true,
  });
  if (healed.result?.exceptionDetails !== undefined) {
    throw new Error(`heal threw ${JSON.stringify(healed.result.exceptionDetails.exception ?? {})}`);
  }
  return healed.result?.result?.value === false;
};

export const hasReadError = async ({ send }) => {
  const checked = await send('Runtime.evaluate', {
    expression: READ_ERROR_CHECK,
    returnByValue: true,
  });
  return checked.result?.result?.value === true;
};

const loadingCheckOf = ({ box: [x, y, width, height] }) => `
[...document.querySelectorAll('[data-skeleton-phase="skeleton"]')].filter((node) => {
  const rect = node.getBoundingClientRect();
  return rect.width > 0 && rect.right > ${x} && rect.left < ${x + width} && rect.bottom > ${y} && rect.top < ${y + height};
}).length`;

export const countLoading = async ({ send, box }) => {
  const checked = await send('Runtime.evaluate', {
    expression: loadingCheckOf({ box }),
    returnByValue: true,
  });
  return checked.result?.result?.value ?? 0;
};
