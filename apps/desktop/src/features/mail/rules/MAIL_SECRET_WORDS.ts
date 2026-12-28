import { phrasePatternOf } from './phrasePatternOf';

export const MAIL_SECRET_WORDS = {
  named: phrasePatternOf({
    phrases: [
      '(?:verification|security|sign[- ]?in|log[- ]?in|one[- ]time|access|confirmation) (?:code|passcode)(?![ -]review)',
      'codice (?:di (?:verifica|accesso|sicurezza|conferma)|otp|monouso)|tuo codice',
      'your (?:[\\w-]{1,40} ){0,3}code',
      '\\d{3,8} (?:is your|[eè] il (?:tuo )?codice)',
      '(?:reset|change) your password|(?:reimposta|cambia|recupera) la (?:tua )?password',
      "magic link|(?:sign|log)[- ]?in link|link (?:di|per l['’]) ?accesso",
      '(?:best[aä]tigungs|sicherheits|verifizierungs|anmelde|einmal)[- ]?code|passwort zur[uü]cksetzen',
      'code de (?:v[eé]rification|s[eé]curit[eé]|confirmation|connexion)',
      'r[eé]initialisation de (?:votre )?mot de passe',
      'c[óo]digo de (?:verificaci[óo]n|seguridad|acceso|confirmaci[óo]n)',
      'restablec\\p{L}{0,8} (?:tu |su )?contrase[nñ]a',
    ],
  }),
  automaticNamed: phrasePatternOf({
    phrases: ['password reset|reimpostazione (?:della )?password'],
  }),
  linkUse: phrasePatternOf({
    phrases: [
      'link works once|link (?:scade|vale|funziona) (?:tra|per|una)',
      '(?:code|link) (?:expires|is valid)',
      'link to (?:sign|log) ?in',
    ],
  }),
  linkPress: phrasePatternOf({
    phrases: ['(?:click|tap) (?:\\p{L}{1,8} ){0,3}to (?:sign|log) ?in'],
  }),
  action: phrasePatternOf({
    phrases: [
      '(?:verify|confirm) (?:your|the|my) (?:new )?(?:e-?mail|account|address|identity)',
      'activate your account|password reset|(?:reset|change|set) (?:your|the|my) password',
      'magic link|(?:sign|log)[- ]?in link|link works once|link to (?:sign|log) ?in',
      '(?:click|tap) (?:\\p{L}{1,8} ){0,3}to (?:sign|log) ?in',
      '(?:conferma|verifica) (?:il tuo |la tua )?(?:indirizzo|e-?mail|account|identit[aà])',
      "attiva (?:il tuo )?account|link (?:di|per l['’]) ?accesso",
      '(?:reimposta|recupera|cambia) (?:la )?(?:tua )?password|reimpostazione (?:della )?password',
      'best[aä]tig\\p{L}{0,4} (?:sie )?(?:ihre|deine) (?:e-?mail\\p{L}{0,10}|konto)',
      'passwort (?:zur[uü]cksetzen|[aä]ndern)|setzen sie ihr passwort',
      '(?:confirmez|v[eé]rifiez) votre (?:adresse|e-?mail|compte)',
      'r[eé]initialis\\p{L}{0,8} (?:de )?(?:votre )?mot de passe',
      '(?:verifica|confirma) tu (?:correo|cuenta|direcci[óo]n)',
      'restablec\\p{L}{0,8} (?:tu |su )?contrase[nñ]a',
    ],
  }),
  credential:
    /(?<!\p{L})(?:password|passwort|kennwort|contrase[nñ]a|mot de passe|passcode|pin)[ \t]{0,3}(?:temporanea|temporary|provvisoria|provisoire|temporal)?[ \t]{0,3}(?::|=|(?<!\p{L})(?:is|[eè]|ist|est|es)(?!\p{L}))[ \t]{0,3}(?=[^\s]{0,40}[\d!#$%^&*])[^\s]{4,40}/iu,
} as const satisfies Record<string, RegExp>;
