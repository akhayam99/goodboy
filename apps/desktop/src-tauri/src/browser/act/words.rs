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

const SECRET: &[&[&str]] = &[
    &["password"],
    &["passwd"],
    &["passcode"],
    &["cvc"],
    &["cvv"],
    &["card", "num"],
    &["card", "no"],
    &["card", "holder"],
    &["card", "exp"],
    &["card", "cc"],
    &["cardholder"],
    &["cardnumber"],
    &["credit", "card"],
    &["debit", "card"],
    &["cc", "num"],
    &["cc", "exp"],
    &["cc", "csc"],
    &["cc", "cvc"],
    &["cc", "name"],
    &["ccnumber"],
    &["otp"],
    &["2fa"],
    &["one", "time"],
    &["security", "code"],
    &["verification", "code"],
    &["codice", "di", "verifica"],
    &["codice", "monouso"],
    &["carta"],
    &["passwort"],
    &["kennwort"],
    &["mot", "de", "passe"],
    &["contrasena"],
    &["senha"],
    &["kreditkarte"],
    &["carte"],
    &["tarjeta"],
    &["cartao"],
    &["token"],
    &["secret"],
    &["api", "key"],
    &["apikey"],
    &["iban"],
    &["seed", "phrase"],
    &["recovery", "code"],
    &["backup", "code"],
    &["private", "key"],
    &["privatekey"],
    &["pincode"],
    &["pin", "code"],
    &["pin", "number"],
    &["segreto"],
    &["chiave", "api"],
    &["chiave", "privata"],
    &["frase", "di", "recupero"],
    &["codice", "di", "recupero"],
    &["geheim"],
    &["api", "schlussel"],
    &["privater", "schlussel"],
    &["geheimer", "schlussel"],
    &["wiederherstellungscode"],
    &["sicherheitscode"],
    &["bestatigungscode"],
    &["einmalcode"],
    &["jeton"],
    &["cle", "api"],
    &["cle", "privee"],
    &["cle", "secrete"],
    &["phrase", "de", "recuperation"],
    &["code", "de", "recuperation"],
    &["code", "de", "secours"],
    &["code", "de", "verification"],
    &["clave", "api"],
    &["clave", "privada"],
    &["clave", "secreta"],
    &["frase", "semilla"],
    &["frase", "de", "recuperacion"],
    &["codigo", "de", "recuperacion"],
    &["codigo", "de", "verificacion"],
    &["codigo", "de", "seguridad"],
    &["segredo"],
    &["chave", "api"],
    &["chave", "privada"],
    &["chave", "secreta"],
    &["frase", "semente"],
    &["frase", "de", "recuperacao"],
    &["codigo", "de", "recuperacao"],
    &["codigo", "de", "verificacao"],
    &["codigo", "de", "seguranca"],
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

fn holds(tokens: &[String], table: &[&[&str]]) -> bool {
    table.iter().any(|phrase| {
        tokens.windows(phrase.len()).any(|window| {
            window
                .iter()
                .zip(phrase.iter())
                .all(|(token, word)| token.starts_with(word))
        })
    })
}

pub(super) fn is_risky(text: &str) -> bool {
    holds(&tokens(text), RISKY)
}

pub(super) fn is_secret_text(text: &str) -> bool {
    holds(&tokens(text), SECRET)
}

pub(super) fn secret_words_json() -> String {
    serde_json::to_string(SECRET).unwrap_or_else(|_| "[]".to_string())
}

pub(super) fn is_passkey_text(text: &str) -> bool {
    holds(&tokens(text), PASSKEY)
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
        let words: Vec<Vec<String>> = serde_json::from_str(&secret_words_json()).expect("json");
        assert!(words.contains(&vec!["api".to_string(), "key".to_string()]));
        assert_eq!(words.len(), SECRET.len());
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
}
