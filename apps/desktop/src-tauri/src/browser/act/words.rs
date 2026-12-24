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
    text.chars()
        .flat_map(|c| match c {
            'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' => vec!['a'],
            'ç' => vec!['c'],
            'è' | 'é' | 'ê' | 'ë' => vec!['e'],
            'ì' | 'í' | 'î' | 'ï' => vec!['i'],
            'ñ' => vec!['n'],
            'ò' | 'ó' | 'ô' | 'õ' | 'ö' => vec!['o'],
            'ù' | 'ú' | 'û' | 'ü' => vec!['u'],
            'ß' => vec!['s', 's'],
            'ý' | 'ÿ' => vec!['y'],
            other => other.to_lowercase().collect(),
        })
        .collect()
}

fn tokens(text: &str) -> Vec<String> {
    folded(text)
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
mod tests {
    use super::*;

    #[test]
    fn finds_a_risky_word_in_each_of_the_six_languages() {
        for text in [
            "Delete invoice",
            "Remove member",
            "Log out",
            "Sign out",
            "Unsubscribe",
            "Approve",
            "Accept terms",
            "Confirm order",
            "Pay now",
            "Buy plan",
            "Send invoice",
            "Publish post",
            "Elimina fattura",
            "Rimuovi membro",
            "Esci",
            "Annulla iscrizione",
            "Approva",
            "Accetta",
            "Conferma ordine",
            "Paga ora",
            "Acquista",
            "Invia fattura",
            "Pubblica",
            "Rechnung löschen",
            "Entfernen",
            "Abmelden",
            "Bestätigen",
            "Jetzt bezahlen",
            "Kaufen",
            "Senden",
            "Veröffentlichen",
            "Supprimer la facture",
            "Se déconnecter",
            "Désabonner",
            "Approuver",
            "Accepter",
            "Confirmer",
            "Payer",
            "Acheter",
            "Envoyer",
            "Publier",
            "Eliminar factura",
            "Cerrar sesión",
            "Darse de baja",
            "Aprobar",
            "Aceptar",
            "Confirmar pedido",
            "Pagar ahora",
            "Comprar",
            "Enviar factura",
            "Publicar",
            "Excluir fatura",
            "Remover",
            "Sair",
            "Aprovar",
            "Aceitar",
            "Cancelar inscrição",
        ] {
            assert!(is_risky(text), "{text}");
        }
    }

    #[test]
    fn finds_a_destructive_word_in_each_of_the_six_languages() {
        for text in [
            "Cancel order",
            "Archive",
            "Revoke access",
            "Reset password link",
            "Destroy",
            "Decline",
            "Annulla",
            "Archivia",
            "Revoca",
            "Reimposta",
            "Distruggi",
            "Rifiuta",
            "Abbrechen",
            "Archivieren",
            "Widerrufen",
            "Zurücksetzen",
            "Ablehnen",
            "Annuler",
            "Archiver",
            "Révoquer",
            "Réinitialiser",
            "Détruire",
            "Refuser",
            "Cancelar",
            "Archivar",
            "Revocar",
            "Restablecer",
            "Destruir",
            "Rechazar",
            "Arquivar",
            "Revogar",
            "Redefinir",
            "Recusar",
        ] {
            assert!(is_risky(text), "{text}");
        }
    }

    #[test]
    fn leaves_a_calm_word_alone() {
        for text in [
            "Open filters",
            "Customer",
            "Orders",
            "Next page",
            "Settings",
            "",
        ] {
            assert!(!is_risky(text), "{text}");
        }
    }

    #[test]
    fn hands_the_page_script_the_same_secret_words() {
        let rows: Vec<serde_json::Value> =
            serde_json::from_str(&secret_words_json()).expect("json");
        assert!(rows
            .iter()
            .any(|row| row["words"] == serde_json::json!(["api", "key"])));
        assert_eq!(rows.len(), SECRET.len());
    }

    #[test]
    fn reads_a_path_the_same_way() {
        assert!(is_risky("/account/delete/42"));
        assert!(is_risky("/sign-out"));
        assert!(is_risky("/logout"));
        assert!(!is_risky("/invoices/42"));
    }

    #[test]
    fn spots_a_secret_and_a_passkey_in_a_label() {
        assert!(is_secret_text("Card number"));
        assert!(is_secret_text("Security code"));
        assert!(is_secret_text("Codice di verifica"));
        assert!(is_secret_text("Mot de passe"));
        assert!(!is_secret_text("Customer"));
        assert!(!is_secret_text("Card title"));
        assert!(!is_secret_text("Add card to board"));
        assert!(!is_secret_text("Cardinality"));
        assert!(is_secret_text("Credit card"));
        assert!(is_secret_text("Cardholder name"));
        assert!(is_secret_text("card_number"));
        assert!(is_secret_text("CC number"));
        for text in [
            "API token",
            "Access token",
            "Client secret",
            "API key",
            "apiKey",
            "IBAN",
            "Seed phrase",
            "Recovery code",
            "Private key",
            "Chiave API",
            "Chiave privata",
            "Codice di recupero",
            "Frase di recupero",
            "Geheimnis",
            "Wiederherstellungscode",
            "Privater Schlüssel",
            "Clé privée",
            "Jeton d'accès",
            "Code de récupération",
            "Clave privada",
            "Código de recuperación",
            "Frase semilla",
            "Chave privada",
            "Código de recuperação",
            "Segredo",
        ] {
            assert!(is_secret_text(text), "{text}");
        }
        assert!(is_passkey_text("Sign in with a passkey"));
        assert!(is_passkey_text("Use a security key"));
        assert!(!is_passkey_text("Comment"));
    }

    #[test]
    fn short_secret_words_match_whole_words_only() {
        for text in [
            "Secretary",
            "Carter",
            "Card notes",
            "Carta de presentación",
            "Pinterest",
            "Spinner",
            "Issn",
        ] {
            assert!(!is_secret_text(text), "{text}");
        }
        for text in [
            "PIN",
            "Your pin",
            "TOTP",
            "Passphrase",
            "SSN",
            "Passphrases",
            "Cvc",
        ] {
            assert!(is_secret_text(text), "{text}");
        }
    }

    #[test]
    fn a_marked_last_word_may_be_a_prefix() {
        assert!(is_secret_text("Passwords"));
        assert!(is_secret_text("Card expiry"));
        assert!(is_secret_text("Kreditkartennummer"));
        assert!(is_secret_text("Carta di credito"));
        assert!(is_secret_text("Numéro de carte"));
    }

    #[test]
    fn hands_the_page_script_the_table_with_its_prefix_marks() {
        let rows: Vec<serde_json::Value> =
            serde_json::from_str(&secret_words_json()).expect("json");
        assert!(rows
            .iter()
            .all(|row| row["words"].is_array() && row["prefix"].is_boolean()));
        let pin = rows
            .iter()
            .find(|row| row["words"] == serde_json::json!(["pin"]));
        assert_eq!(
            pin.map(|row| row["prefix"].clone()),
            Some(serde_json::json!(false))
        );
    }

    #[test]
    fn a_path_is_risky_only_by_whole_words() {
        for path in [
            "/pay",
            "/cart/pay",
            "/orders/3/delete",
            "/archive/3",
            "/sign-out",
            "/orders?do=remove",
            "/app#/delete/3",
        ] {
            assert!(is_risky_path(path), "{path}");
        }
        for path in [
            "/payments",
            "/payments/42",
            "/archives",
            "/deleted",
            "/sender",
            "/invoices/42",
        ] {
            assert!(!is_risky_path(path), "{path}");
        }
    }
}
