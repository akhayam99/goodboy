const BLOCK_ANCHOR_STEPS = new Set(['plan-mark']);

export const demoStepProblemOf = ({ entry }) => {
  if (entry.hasBrief === false) {
    return 'brief never reached its full text';
  }
  if (entry.isSettled === false) {
    return 'ring never held still on a usable control';
  }
  if (entry.usedFallback === true && !BLOCK_ANCHOR_STEPS.has(entry.id)) {
    return 'ring centre is not a control; pressed another control inside the ring';
  }
  if (entry.resultMs < 0) {
    return `result never showed; header: ${entry.headerAfter}`;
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
  return undefined;
};
