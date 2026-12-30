export const MAIL_CODE_WORDS = {
  strong:
    /(?<!\p{L})(?:codes?|codic[ei]|c[óo]digos?|passcode|pin|tan|clave|kennwort|einmalpasswort|\p{L}{2,20}code)(?!\p{L})/iu,
  personal:
    /(?<!\p{L})(?:(?:your|ihr|dein|tuo|votre|tu|su) (?:\p{L}{2,20} ){0,2}(?:code|codice|c[óo]digo)|(?:verification|confirmation|security|sign[- ]?in|log[- ]?in|access|one[- ]time|otp) code|codice (?:di (?:verifica|accesso|sicurezza|conferma)|otp|monouso)|code de (?:v[eé]rification|s[eé]curit[eé]|confirmation|connexion)|c[óo]digo de (?:verificaci[óo]n|seguridad|acceso|confirmaci[óo]n)|(?:best[aä]tigungs|sicherheits|verifizierungs|anmelde|einmal)[- ]?code|(?:(?:the|this) |(?<!\p{L} ))(?:code|codice|c[óo]digo)[ \t]{0,3}(?:(?:is|[eè]|ist|es|est)(?!\p{L})|[:=])|pin|passcode|tan|kennwort|einmalpasswort|clave)(?!\p{L})/iu,
  named:
    /(?<!\p{L})(?:(?:verification|confirmation|security|sign[- ]?in|log[- ]?in|access|authentication|one[- ]time|otp|2fa) code|passcode|codice (?:di (?:verifica|accesso|sicurezza|conferma|autenticazione)|otp|monouso)|code (?:de (?:v[eé]rification|s[eé]curit[eé]|confirmation|connexion)|[aà] usage unique)|c[óo]digo de (?:verificaci[óo]n|seguridad|acceso|confirmaci[óo]n|un solo uso)|(?:best[aä]tigungs|sicherheits|verifizierungs|anmelde|einmal)[- ]?code|einmalpasswort)(?!\p{L})/iu,
  weak: /(?<!\p{L})(?:otp|2fa|one[- ]time|v[eé]rif\p{L}{0,8}|confirm(?:ez|ar)?|conferma(?:re)?|password|passwort|contrase[nñ]a|mot de passe|best[aä]tig\p{L}{0,8}|sign[- ]?in|log[- ]?in|accedi|accesso)(?!\p{L})/iu,
} as const satisfies Record<string, RegExp>;
