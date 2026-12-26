export const LAYOUT_SHIFT_LIMIT = 0.05;
export const LONG_TASK_LIMIT_MS = 200;

export const demoStepProblemOf = ({ entry }) => {
  if (entry.hasBrief === false) {
    return 'brief never reached its full text';
  }
  if (entry.isSettled === false) {
    return 'ring never held still on a usable control';
  }
  if (entry.usedFallback === true) {
    return 'ring centre is not a control; pressed another control inside the ring';
  }
  if (entry.resultMs < 0) {
    return `the guide never went on; dock: ${entry.headerAfter}`;
  }
  if (entry.advanceMs !== undefined && entry.advanceMs < 0) {
    return `group never moved on; hash: ${entry.advancedTo}`;
  }
  if (entry.guideLayers !== undefined && entry.guideLayers.length > 0) {
    return `guide layer drawn inside the app frame: ${entry.guideLayers.join(', ')}`;
  }
  if (entry.dockCoversApp === true) {
    return 'dock covers app pixels';
  }
  if (entry.layoutShift !== undefined && entry.layoutShift > LAYOUT_SHIFT_LIMIT) {
    return `layout shifted ${entry.layoutShift} (limit ${LAYOUT_SHIFT_LIMIT})`;
  }
  if (entry.longTaskMs !== undefined && entry.longTaskMs > LONG_TASK_LIMIT_MS) {
    return `long task of ${entry.longTaskMs} ms (limit ${LONG_TASK_LIMIT_MS} ms)`;
  }
  return undefined;
};
