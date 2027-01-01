use super::consent_words::{
    ends_to_agree, ends_to_go_on, is_bare_yes, starts_to_agree, starts_to_go_on,
};
use super::press_words::{ends_with, has_phrase, starts_with, Phrases};
use super::words::tokens;

const COMMITS_TO_PAY: Phrases = &[
    &["book"],
    &["reserve"],
    &["order"],
    &["renew"],
    &["transfer"],
    &["bid"],
    &["place"],
    &["rent"],
    &["hire"],
    &["buy"],
    &["charge"],
    &["refund"],
    &["start", "subscription"],
    &["start", "your", "subscription"],
    &["prenota"],
    &["prenotare"],
    &["riserva"],
    &["ordina"],
    &["rinnova"],
    &["trasferisci"],
    &["offri"],
    &["noleggia"],
    &["rimborsa"],
    &["addebita"],
    &["buchen"],
    &["reservieren"],
    &["verlangern"],
    &["uberweisen"],
    &["bieten"],
    &["mieten"],
    &["erstatten"],
    &["zahlungspflichtig"],
    &["reserver"],
    &["renouveler"],
    &["virer"],
    &["louer"],
    &["rembourser"],
    &["encherir"],
    &["passer", "commande"],
    &["passer", "la", "commande"],
    &["reservar"],
    &["reserva"],
    &["ordenar"],
    &["renovar"],
    &["transferir"],
    &["pujar"],
    &["alquilar"],
    &["reembolsar"],
    &["realizar", "pedido"],
    &["realizar", "el", "pedido"],
    &["hacer", "pedido"],
    &["encomendar"],
    &["reserve"],
    &["alugar"],
    &["fazer", "pedido"],
    &["fechar", "pedido"],
];

const ONLY_SHOWS: Phrases = &[
    &["order", "by"],
    &["order", "details"],
    &["order", "history"],
    &["order", "status"],
    &["order", "number"],
    &["transfer", "history"],
    &["book", "details"],
    &["ordina", "per"],
    &["ordenar", "por"],
    &["got", "it"],
];

const PAYMENT: Phrases = &[
    &["payment"],
    &["subscription"],
    &["pagamento"],
    &["abbonamento"],
    &["zahlung"],
    &["abonnement"],
    &["paiement"],
    &["pago"],
    &["suscripcion"],
    &["assinatura"],
];

const MAX_WORDS: usize = 5;

pub(super) fn may_commit_to_pay(text: &str) -> bool {
    let words = tokens(text);
    if words.is_empty() || words.len() > MAX_WORDS || is_bare_yes(text) {
        return false;
    }
    if has_phrase(&words, ONLY_SHOWS) {
        return false;
    }
    starts_with(&words, COMMITS_TO_PAY)
        || ends_with(&words, COMMITS_TO_PAY)
        || starts_to_agree(&words)
        || ends_to_agree(&words)
        || ends_to_go_on(&words)
        || (starts_to_go_on(&words) && has_phrase(&words, PAYMENT))
}
