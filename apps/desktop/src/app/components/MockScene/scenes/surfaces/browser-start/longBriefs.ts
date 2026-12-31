const STEPS = [
  'Read the whole list of commands again (query browser --help, and the help of any new one). Look for a way to open an address and to press keys.',
  "Bring the tab to https://analytics.eu-west.reports.harborline-payments-api.acme.test/reports/2026/q4/refunds-and-credit-retries/weekly-overview?view=top-pages: by address if a command exists, otherwise by clicking the link to the report. Read the controls again right before each click; if a click answers 'that control is gone', wait for the page to settle and try again, at most 3 times.",
  'Open the menu of the description, choose Edit, and note the current text exactly.',
  "At the end of the description put the 'Top pages' block from the attached report, with the visits of last week. If a block with that name already exists, fill that one and do not add a second.",
  'Save, reload, and check that the numbers show and that the rest is unchanged.',
];

const GOAL =
  'Goal: add the top pages of last week to the description of the refunds report. The person asked for this edit. The attached report has the numbers, their order and the exact text.';

const LIMITS =
  'Limits: use only the browser commands as offered; if one refuses, do not look for a way around it. Do not change the title, the owner or the labels, post no comment. If the edit cannot be saved, cancel it.';

const NUMBERED = STEPS.map((step, index) => `${index + 1}. ${step}`);

export const LONG_BRIEF = `${GOAL}\n\nSteps:\n${NUMBERED.join('\n')}\n\n${LIMITS}`;

export const ONE_BLOCK_BRIEF = `${GOAL} Steps: ${NUMBERED.join(' ')} ${LIMITS}`;
