export const HEAL = `
(async () => {
  const { useAppStore } = await import('/src/store/index.ts');
  const internals = window.__TAURI_INTERNALS__ ?? { invoke: async () => null };
  const original = internals.invoke;
  internals.invoke = async (cmd, args, options) => {
    if (cmd === 'worktree_status') {
      const mounts = Object.values(useAppStore.getState().sessionProjectMounts).flat();
      const mount = mounts.find((item) => item.worktreePath === args?.worktreePath);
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
    }
    return original(cmd, args, options);
  };
  document.querySelectorAll('[data-read-retry] button').forEach((button) => button.click());
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return document.body.innerText.includes("Couldn't read");
})()
`;
