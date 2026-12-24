export const PLACE_ROWS = {
  contextSection: 'context.section',
  changesMode: 'changes.mode',
  filesOpen: 'files.open',
  filesMount: 'files.mount',
  runsStart: 'runs.start',
  boardLead: 'board.lead',
  leadCard: 'lead.card',
} as const satisfies Readonly<Record<string, string>>;
