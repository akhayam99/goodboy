export const checkFeatures = ({ fail, rules, viewport, budget }) => {
  const clusterCap = budget.clusterMaxByViewport?.[viewport.name];
  if (clusterCap !== undefined) {
    rules.clusterHeights
      .filter((cluster) => cluster.height > clusterCap)
      .forEach((cluster) =>
        fail(`cluster ${cluster.name} is ${cluster.height} px tall, the budget is ${clusterCap}`),
      );
  }
};
