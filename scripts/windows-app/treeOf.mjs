export const treeOf = ({ processes, root }) => {
  const startedOf = new Map(processes.map(({ id, started }) => [id, started]));
  const isChildOf = ({ started, parent }) => started >= (startedOf.get(parent) ?? 0);
  const found = new Set([root]);
  let before = 0;
  while (found.size > before) {
    before = found.size;
    for (const process of processes) {
      if (found.has(process.parent) && isChildOf(process)) {
        found.add(process.id);
      }
    }
  }
  return processes.filter(({ id }) => found.has(id));
};
