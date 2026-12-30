export const treeOf = ({ processes, root }) => {
  const found = new Set([root]);
  let before = 0;
  while (found.size > before) {
    before = found.size;
    for (const { id, parent } of processes) {
      if (found.has(parent)) {
        found.add(id);
      }
    }
  }
  return processes.filter(({ id }) => found.has(id));
};
