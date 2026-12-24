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
fn finds_a_word_in_capitals_or_with_its_accent_typed_apart() {
    for text in [
        "LÖSCHEN",
        "BESTÄTIGEN",
        "ZURÜCKSETZEN",
        "SE DÉCONNECTER",
        "Lo\u{308}schen",
    ] {
        assert!(is_risky(text), "{text}");
    }
    assert!(is_secret_text("CONTRASEÑA"));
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
    let rows: Vec<serde_json::Value> = serde_json::from_str(&secret_words_json()).expect("json");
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
    assert!(is_secret_text("Enter the 6-digit code"));
    assert!(!is_secret_text("Promo code"));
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
    let rows: Vec<serde_json::Value> = serde_json::from_str(&secret_words_json()).expect("json");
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

#[test]
fn finds_a_word_that_changes_something_in_a_menu_in_each_of_the_six_languages() {
    for text in [
        "Move to trash",
        "Post",
        "Share",
        "Submit",
        "Save",
        "Merge",
        "Close as not planned",
        "Transfer",
        "Block user",
        "Report",
        "Leave",
        "Invite",
        "Forward",
        "Reply",
        "Order",
        "Checkout",
        "Subscribe",
        "Upgrade",
        "Deploy",
        "Restart",
        "Stop",
        "Disable",
        "Empty bin",
        "Clear",
        "Unpublish",
        "Make public",
        "Sposta nel cestino",
        "Condividi",
        "Salva",
        "Unisci",
        "Chiudi",
        "Blocca utente",
        "Rendi pubblico",
        "In den Papierkorb",
        "Teilen",
        "Speichern",
        "Zusammenführen",
        "Schließen",
        "Öffentlich machen",
        "Mettre à la corbeille",
        "Partager",
        "Enregistrer",
        "Fermer",
        "Rendre public",
        "Mover a la papelera",
        "Compartir",
        "Guardar",
        "Cerrar",
        "Hacer público",
        "Mover para a lixeira",
        "Compartilhar",
        "Salvar",
        "Fechar",
        "Tornar público",
        "Lock conversation",
        "Unlock",
        "Make owner",
        "Set as admin",
        "Suspend",
        "Mark as spam",
        "Assign to me",
        "Unassign",
        "Ban",
        "Promote",
        "Demote",
        "Rendi proprietario",
        "Sospendi",
        "Segna come spam",
        "Assegna a me",
        "Sblocca",
        "Zum Inhaber machen",
        "Zuweisen",
        "Suspendieren",
        "Entsperren",
        "Verrouiller",
        "Rendre propriétaire",
        "Suspendre",
        "Attribuer",
        "Hacer propietario",
        "Suspender",
        "Asignar",
        "Desbloquear",
        "Tornar proprietário",
        "Atribuir",
        "Trancar",
    ] {
        assert!(is_risky_entry(text), "{text}");
    }
}

#[test]
fn a_menu_word_is_whole_and_counts_in_a_menu_only() {
    for text in [
        "Orders",
        "Posts",
        "Reports",
        "Public holidays",
        "Assignments",
        "Locksmith",
        "Owner",
    ] {
        assert!(!is_risky_entry(text), "{text}");
    }
    for text in ["Move to trash", "Share", "Save", "Lock", "Assign"] {
        assert!(!is_risky(text), "{text}");
        assert!(!is_risky_path(text), "{text}");
    }
    assert!(is_risky_entry("Delete"));
}
