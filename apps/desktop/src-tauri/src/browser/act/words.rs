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
    &["annulla", "iscrizione"],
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
    &["cancelar", "suscripcion"],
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
    &["cancelar", "inscricao"],
    &["aprovar"],
    &["aceitar"],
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
        assert!(is_passkey_text("Sign in with a passkey"));
        assert!(is_passkey_text("Use a security key"));
        assert!(!is_passkey_text("Comment"));
    }
}
