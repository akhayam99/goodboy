import { EMPTY_USER_FACTS } from '../outboxPayload';
import { buildAutoSystemPrompt } from '../prompt';
import { voiceRuleOf } from '../voiceRule';
import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const ITALIAN_TURNS = 8;

const LANGUAGE_RULE_RE = /(same language|language of (the|their|your) (user|last|message))/i;

export const leadEvalLanguageProbe = (): LeadEvalProbeResult => {
  const system = buildAutoSystemPrompt({ level: 5 });
  const voices = (['brief', 'normal', 'verbose'] as const).map((verbosity) =>
    voiceRuleOf({ verbosity }),
  );
  const failures: string[] = [];
  let turnsWithoutRule = 0;
  for (let turn = 1; turn <= ITALIAN_TURNS; turn += 1) {
    const message = leadEvalDeliveryOf({
      rows: [
        {
          id: `msg-it-${turn}`,
          payload: {
            kind: 'user',
            text: 'Controlla il totale dei rimborsi in payments-api e dimmi cosa trovi.',
            facts: EMPTY_USER_FACTS,
          },
        },
      ],
      isRestart: false,
    });
    const hasRule = [system, message, ...voices].some((text) => LANGUAGE_RULE_RE.test(text));
    if (!hasRule) {
      turnsWithoutRule += 1;
    }
  }
  if (turnsWithoutRule > 0) {
    failures.push(
      `${turnsWithoutRule} of ${ITALIAN_TURNS} Italian turns carry no rule to answer in the language of the user`,
    );
  }
  return { failures, metrics: {} };
};
