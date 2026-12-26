import { describe, expect, it } from 'vitest';
import { mailKindOf } from './mailKindOf';
import { mailOf } from './testing/mailOf';

const SERVICE = 'no-reply@acme.example';
const PERSON = 'hello@acme.example';
const LONG = 'We are glad to have you with us. '.repeat(140);
const LIST = { 'list-unsubscribe': '<https://acme.example/u>' };

type Case = readonly [from: string, subject: string, text: string];

const HELD: ReadonlyArray<Case> = [
  [PERSON, 'Hi', 'Code: 482913'],
  [PERSON, 'Welcome', 'Use 482913 to verify your email address'],
  [PERSON, 'Verify your email address', 'https://acme.example/e?t=9f8a7b6c5d4e'],
  [PERSON, 'Your account', 'Your PIN is 4829'],
  [PERSON, 'Hi', 'Passcode: 482913'],
  [PERSON, 'Hi', 'confirmation code: R4T-9PQ'],
  [SERVICE, 'Password reset', 'https://acme.example/account/abc'],
  [PERSON, 'Konto', 'Ihr Code 482913'],
  [SERVICE, 'Action required', 'Your verification code is 482913'],
  [SERVICE, 'Your statement', `${LONG}\nYour verification code is 482913`],
  [PERSON, 'Fwd: access', 'see below\nFrom: Acme\nYour login code is 482913'],
  [PERSON, 'Hi', '4 8 2 9 1 3 is your one-time code'],
  [SERVICE, 'Confirm it is you', 'Enter this to sign in:\n\nAB12-CD34\n\nThank you.'],
  [SERVICE, 'Sicurezza', 'Usa 482913 per verificare il tuo indirizzo email.'],
  [PERSON, 'Accesso', 'Il tuo PIN è 4829.'],
  [SERVICE, 'Banca', 'Inserisci il codice 551 872 per confermare.'],
  [PERSON, 'Area clienti', 'La tua password temporanea: Xy7#kq2m'],
  [SERVICE, 'Sicherheit', 'Ihr Bestätigungscode lautet 482913.'],
  [SERVICE, 'Anmeldung', 'Geben Sie diesen Einmalcode ein:\n\n482913'],
  [PERSON, 'Konto', 'Bitte bestätigen Sie Ihre E-Mail-Adresse: https://acme.example/k/abc'],
  [SERVICE, 'Vérification', 'Votre code de vérification est 482913.'],
  [PERSON, 'Compte', 'Saisissez 482913 pour la vérification.'],
  [SERVICE, 'Mot de passe', 'Réinitialisez votre mot de passe : https://acme.example/r/abc'],
  [SERVICE, 'Seguridad', 'Tu código de verificación es 482913.'],
  [PERSON, 'Cuenta', 'Introduce 482913 para verificar tu correo.'],
  [SERVICE, 'Contraseña', 'Restablecer tu contraseña: https://acme.example/r/abc'],
  [PERSON, 'Your link', 'https://acme.example/login?token=9f8a7b6c'],
  [SERVICE, 'Enter Acme', 'https://acme.example/magic/abc'],
  [SERVICE, 'Sign in to Acme', 'Click the link to sign in. It expires in 15 minutes.'],
  [PERSON, 'Hi', 'G-482913 is your Acme verification code'],
  [SERVICE, 'Hi', 'code\u200b: 48\u200b2913'],
  [SERVICE, 'Hi', 'Your verification code: ABCDE1'],
  [PERSON, 'Hi', 'Security code: WXYZ-ABCD'],
];

const OPEN: ReadonlyArray<Case> = [
  [PERSON, 'Door', 'The door code is 914 220, see you there.'],
  [SERVICE, 'Your statement', 'Log in to your account to view your statement'],
  [SERVICE, 'Your statement', 'Log in to your account: https://bank.example/login'],
  [SERVICE, 'Log in to read more', 'Log in to read more https://acme.example/signin'],
  [SERVICE, 'Winter sale', 'Use your promo code WINTER20 at checkout.'],
  [PERSON, 'OTP rollout plan', 'The OTP rollout plan starts in 2027 with 4000 users.'],
  ['notifications@acme.example', 'Add 2FA to login (PR #9)', 'Please review 2FA for login.'],
  [SERVICE, 'Order 482913 shipped', 'Your order number 482913 is on its way.'],
  [SERVICE, 'Invoice 482913', 'Invoice 482913 for 340.00 € is due on 4 January.'],
  [PERSON, 'Call me', 'Call me on +39 333 123 4567 tomorrow.'],
  [PERSON, 'Date', 'The review is on 25/12/2026 at 10:00.'],
  [PERSON, 'the code you sent', 'Your code is clean, I like it.'],
  [PERSON, 'Codice', 'Ho guardato il codice di notify-relay: bel lavoro.'],
  [SERVICE, 'Autumn sale', 'Your code: SAVE20. Valid until Friday.'],
  [SERVICE, 'Sconti', 'Usa il codice sconto FESTE20 entro mezzanotte.'],
  [SERVICE, 'Il tuo ordine', 'Ordine n. 482913 spedito. Codice tracking 99281734.'],
  [PERSON, 'Errore', "L'export fallisce con error code 500 su 1200 righe."],
  [PERSON, 'HBL-412', 'The code for HBL-412 is merged.'],
  [SERVICE, 'Rechnung', 'Rechnung 482913 über 24,90 € ist fällig. Rabattcode WINTER20.'],
  [PERSON, 'Termin', 'Wir sehen uns am 12.01.2027 um 14:30.'],
  [SERVICE, 'Votre commande', 'Commande 482913 expédiée. Code promo NOEL2027.'],
  [PERSON, 'Réunion', 'Appelez-moi au 01 23 45 67 89.'],
  [SERVICE, 'Tu pedido', 'Pedido 482913 enviado. Código postal 28013.'],
  [PERSON, 'Cita', 'Nos vemos el 25/12/2026, teléfono 912 345 678.'],
  [SERVICE, 'News', 'How to reset your router: https://acme.example/blog/reset-router-2027'],
  [SERVICE, 'News', 'Read it: https://acme.example/unsubscribe?token=9f8a7b6c5d'],
  [PERSON, 'SHA', 'We moved to SHA-256 and UTF-8 in the code.'],
];

describe('a mail with a code or a sign-in link', () => {
  it.each(HELD)('is private: %s / %s / %s', (from, subject, text) => {
    expect(mailKindOf({ mail: mailOf({ from, subject, text }) })).toBe('private');
  });

  it.each(HELD)('stays private on a list: %s / %s / %s', (from, subject, text) => {
    expect(mailKindOf({ mail: mailOf({ from, subject, text, headers: LIST }) })).toBe('private');
  });

  it.each(OPEN)('is open: %s / %s / %s', (from, subject, text) => {
    expect(mailKindOf({ mail: mailOf({ from, subject, text }) })).not.toBe('private');
  });
});
