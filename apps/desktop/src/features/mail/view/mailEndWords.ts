export const MAIL_END_WORDS = {
  leaving:
    /unsubscribe|opt[ -]out|(?:manage|update|change) (?:your |my )?(?:e-?mail |mail )?(?:preferences|subscription)|disiscri|annulla (?:l'|la )?iscrizione|gestisci (?:le )?(?:tue )?preferenze|abmelden|abbestellen|d\u00E9sabonner|d\u00E9sinscrire|darse de baja/i,
  rights:
    /^\s{0,4}(?:copyright\s{1,4})?(?:\u00A9|\(c\) ?\d{4})|(?:^|[.,;|\u00B7\u2013\u2014-])\s{0,4}(?:all rights reserved|tutti i diritti riservati|alle rechte vorbehalten|tous droits r\u00E9serv\u00E9s)/i,
  notice:
    /privacy (?:policy|notice|statement)|terms of (?:service|use)|informativa (?:sulla )?privacy|(?:you are|you're|you) receiv(?:ed|ing) this|this (?:e-?mail|mail|message) was sent to|do not reply to this|hai ricevuto quest|ricevi quest|non rispondere a quest|registered office|sede legale|partita iva|p\. ?iva|view (?:this (?:e-?mail )?)?in (?:your )?browser/i,
} as const;
