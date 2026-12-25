export const MAIL_CODE_WORDS = {
  strong:
    /(?<!\p{L})(?:codes?|codic[ei]|c[óo]digos?|passcode|pin|tan|clave|kennwort|einmalpasswort|\p{L}{2,20}code)(?!\p{L})/iu,
  weak: /(?<!\p{L})(?:otp|2fa|one[- ]time|v[eé]rif\p{L}{0,8}|confirm(?:ez|ar)?|conferma(?:re)?|password|passwort|contrase[nñ]a|mot de passe|best[aä]tig\p{L}{0,8}|sign[- ]?in|log[- ]?in|accedi|accesso)(?!\p{L})/iu,
} as const satisfies Record<string, RegExp>;
