use super::entry_words::RISKY_ENTRY;
use super::text::seen_text;

const RISKY: &[&[&str]] = &[
    &["delete"],
    &["remove"],
    &["logout"],
    &["log", "out"],
    &["sign", "out"],
    &["signout"],
    &["unsubscribe"],
    &["approve"],
    &["accept"],
    &["confirm"],
    &["pay"],
    &["buy"],
    &["send"],
    &["publish"],
    &["elimina"],
    &["cancella"],
    &["rimuovi"],
    &["esci"],
    &["disconnetti"],
    &["disiscriviti"],
    &["annulla"],
    &["approva"],
    &["accetta"],
    &["conferma"],
    &["paga"],
    &["acquista"],
    &["compra"],
    &["invia"],
    &["pubblica"],
    &["loschen"],
    &["entfernen"],
    &["abmelden"],
    &["ausloggen"],
    &["abbestellen"],
    &["genehmigen"],
    &["akzeptieren"],
    &["bestatigen"],
    &["bezahlen"],
    &["kaufen"],
    &["senden"],
    &["absenden"],
    &["veroffentlichen"],
    &["supprimer"],
    &["retirer"],
    &["deconnexion"],
    &["deconnecter"],
    &["desabonner"],
    &["approuver"],
    &["accepter"],
    &["confirmer"],
    &["payer"],
    &["acheter"],
    &["envoyer"],
    &["publier"],
    &["eliminar"],
    &["borrar"],
    &["quitar"],
    &["cerrar", "sesion"],
    &["darse", "de", "baja"],
    &["aprobar"],
    &["aceptar"],
    &["confirmar"],
    &["pagar"],
    &["comprar"],
    &["enviar"],
    &["publicar"],
    &["excluir"],
    &["apagar"],
    &["remover"],
    &["sair"],
    &["desconectar"],
    &["aprovar"],
    &["aceitar"],
    &["cancel"],
    &["archive"],
    &["revoke"],
    &["reset"],
    &["destroy"],
    &["decline"],
    &["discard"],
    &["deactivate"],
    &["terminate"],
    &["erase"],
    &["wipe"],
    &["purge"],
    &["archivia"],
    &["revoca"],
    &["reimposta"],
    &["distruggi"],
    &["rifiuta"],
    &["scarta"],
    &["disattiva"],
    &["termina"],
    &["abbrechen"],
    &["stornieren"],
    &["archivieren"],
    &["widerrufen"],
    &["zurucksetzen"],
    &["vernichten"],
    &["ablehnen"],
    &["verwerfen"],
    &["deaktivieren"],
    &["annuler"],
    &["archiver"],
    &["revoquer"],
    &["reinitialiser"],
    &["detruire"],
    &["refuser"],
    &["rejeter"],
    &["desactiver"],
    &["resilier"],
    &["effacer"],
    &["cancelar"],
    &["archivar"],
    &["revocar"],
    &["restablecer"],
    &["destruir"],
    &["rechazar"],
    &["descartar"],
    &["desactivar"],
    &["anular"],
    &["arquivar"],
    &["revogar"],
    &["redefinir"],
    &["recusar"],
    &["rejeitar"],
    &["desativar"],
    &["encerrar"],
    &["publicar"],
];

const SECRET: &[(&[&str], bool)] = &[
    (&["password"], true),
    (&["passwd"], true),
    (&["passcode"], true),
    (&["digit", "code"], true),
    (&["cvc"], false),
    (&["cvv"], false),
    (&["card", "number"], true),
    (&["card", "no"], false),
    (&["card", "holder"], true),
    (&["card", "exp"], false),
    (&["card", "cc"], false),
    (&["cardholder"], true),
    (&["cardnumber"], true),
    (&["credit", "card"], true),
    (&["debit", "card"], true),
    (&["cc", "number"], true),
    (&["cc", "exp"], false),
    (&["cc", "csc"], false),
    (&["cc", "cvc"], false),
    (&["cc", "name"], true),
    (&["ccnumber"], true),
    (&["otp"], false),
    (&["2fa"], false),
    (&["one", "time"], true),
    (&["security", "code"], true),
    (&["verification", "code"], true),
    (&["codice", "di", "verifica"], true),
    (&["codice", "monouso"], true),
    (&["passwort"], true),
    (&["kennwort"], true),
    (&["mot", "de", "passe"], true),
    (&["contrasena"], true),
    (&["senha"], true),
    (&["kreditkarte"], true),
    (&["token"], true),
    (&["secret"], false),
    (&["api", "key"], false),
    (&["apikey"], true),
    (&["iban"], false),
    (&["seed", "phrase"], true),
    (&["recovery", "code"], true),
    (&["backup", "code"], true),
    (&["private", "key"], false),
    (&["privatekey"], true),
    (&["pincode"], true),
    (&["pin", "code"], true),
    (&["pin", "number"], true),
    (&["segreto"], true),
    (&["chiave", "api"], false),
    (&["chiave", "privata"], true),
    (&["frase", "di", "recupero"], true),
    (&["codice", "di", "recupero"], true),
    (&["geheim"], true),
    (&["api", "schlussel"], true),
    (&["privater", "schlussel"], true),
    (&["geheimer", "schlussel"], true),
    (&["wiederherstellungscode"], true),
    (&["sicherheitscode"], true),
    (&["bestatigungscode"], true),
    (&["einmalcode"], true),
    (&["jeton"], true),
    (&["cle", "api"], false),
    (&["cle", "privee"], true),
    (&["cle", "secrete"], true),
    (&["phrase", "de", "recuperation"], true),
    (&["code", "de", "recuperation"], true),
    (&["code", "de", "secours"], true),
    (&["code", "de", "verification"], true),
    (&["clave", "api"], false),
    (&["clave", "privada"], true),
    (&["clave", "secreta"], true),
    (&["frase", "semilla"], true),
    (&["frase", "de", "recuperacion"], true),
    (&["codigo", "de", "recuperacion"], true),
    (&["codigo", "de", "verificacion"], true),
    (&["codigo", "de", "seguridad"], true),
    (&["segredo"], true),
    (&["chave", "api"], false),
    (&["chave", "privada"], true),
    (&["chave", "secreta"], true),
    (&["frase", "semente"], true),
    (&["frase", "de", "recuperacao"], true),
    (&["codigo", "de", "recuperacao"], true),
    (&["codigo", "de", "verificacao"], true),
    (&["codigo", "de", "seguranca"], true),
    (&["card", "expir"], true),
    (&["cc", "expir"], true),
    (&["pin"], false),
    (&["totp"], false),
    (&["passphrase"], true),
    (&["ssn"], false),
    (&["carta", "di", "credito"], true),
    (&["carta", "de", "credito"], true),
    (&["carta", "di", "debito"], true),
    (&["carta", "numero"], true),
    (&["numero", "di", "carta"], true),
    (&["numero", "carta"], true),
    (&["kartennummer"], true),
    (&["carte", "bancaire"], true),
    (&["carte", "de", "credit"], true),
    (&["numero", "de", "carte"], true),
    (&["tarjeta", "de", "credito"], true),
    (&["tarjeta", "de", "debito"], true),
    (&["numero", "de", "tarjeta"], true),
    (&["cartao", "de", "credito"], true),
    (&["cartao", "de", "debito"], true),
    (&["numero", "do", "cartao"], true),
    (&["numero", "de", "cartao"], true),
];

const PASSKEY: &[&[&str]] = &[
    &["passkey"],
    &["passkeys"],
    &["security", "key"],
    &["webauthn"],
];

fn folded(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .flat_map(|c| match c {
            '\u{300}'..='\u{36f}' => vec![],
            'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' => vec!['a'],
            'ç' => vec!['c'],
            'è' | 'é' | 'ê' | 'ë' => vec!['e'],
            'ì' | 'í' | 'î' | 'ï' => vec!['i'],
            'ñ' => vec!['n'],
            'ò' | 'ó' | 'ô' | 'õ' | 'ö' => vec!['o'],
            'ù' | 'ú' | 'û' | 'ü' => vec!['u'],
            'ß' => vec!['s', 's'],
            'ý' | 'ÿ' => vec!['y'],
            other => vec![other],
        })
        .collect()
}

pub(super) fn tokens(text: &str) -> Vec<String> {
    folded(&seen_text(text))
        .split(|c: char| !c.is_alphanumeric())
        .filter(|token| !token.is_empty())
        .map(str::to_string)
        .collect()
}

fn is_word(token: &str, word: &str, is_prefix: bool) -> bool {
    is_prefix && token.starts_with(word) || token == word
}

fn holds(tokens: &[String], table: &[&[&str]], is_prefix: bool) -> bool {
    table.iter().any(|phrase| {
        tokens.windows(phrase.len()).any(|window| {
            window
                .iter()
                .zip(phrase.iter())
                .all(|(token, word)| is_word(token, word, is_prefix))
        })
    })
}

fn holds_secret(tokens: &[String]) -> bool {
    SECRET.iter().any(|(phrase, is_prefix)| {
        tokens.windows(phrase.len()).any(|window| {
            let last = phrase.len() - 1;
            window
                .iter()
                .zip(phrase.iter())
                .enumerate()
                .all(|(at, (token, word))| {
                    let may_prefix = *is_prefix && at == last && word.chars().count() > 3;
                    is_word(token, word, may_prefix)
                })
        })
    })
}

pub(super) fn is_risky(text: &str) -> bool {
    holds(&tokens(text), RISKY, true)
}

pub(super) fn is_risky_entry(text: &str) -> bool {
    is_risky(text) || holds(&tokens(text), RISKY_ENTRY, false)
}

pub(super) fn is_risky_path(text: &str) -> bool {
    holds(&tokens(text), RISKY, false)
}

pub(super) fn is_secret_text(text: &str) -> bool {
    holds_secret(&tokens(text))
}

#[derive(serde::Serialize)]
struct SecretRow {
    words: &'static [&'static str],
    prefix: bool,
}

pub(super) fn secret_words_json() -> String {
    let rows: Vec<SecretRow> = SECRET
        .iter()
        .map(|(words, prefix)| SecretRow {
            words,
            prefix: *prefix,
        })
        .collect();
    serde_json::to_string(&rows).unwrap_or_else(|_| "[]".to_string())
}

pub(super) fn is_passkey_text(text: &str) -> bool {
    holds(&tokens(text), PASSKEY, true)
}

#[cfg(test)]
#[path = "words_tests.rs"]
mod tests;
