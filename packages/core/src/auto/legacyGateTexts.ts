export const LEGACY_GATE_TEXTS = {
  noProgress:
    'The Lead answered three times in a row without handing work over or saying anything. Retry to try again.',
  budget: 'The budget left does not cover another Lead turn. Raise the limit to go on.',
  returns:
    'Agents came back to the Lead more than 6 times in 30 minutes. Retry to let the Lead decide again, or tell it what to change.',
  returnsNoLimit: 'Agents came back to the Lead 6 times in 30 minutes with no limit set.',
  staleDecide: 'The Lead stopped answering before it replied. Retry to send the message again.',
  timeLimit: 'This conversation reached its time limit.',
  refusedPrefix: 'The Lead kept trying to hand work over',
} as const;
