export const MAIL_ROLE_ADDRESS = {
  campaign:
    /^(?:[^@]{1,64}[+._-])?(?:promotions?|promos?|promozioni|offers?|offerte|deals?|newsletters?|news|digest|job-?alerts?|recommendations?|ispirazioni|inspiration|campaigns?|angebote|ofertas|offres)(?:[+._-][^@]{0,64})?@/i,
  shared:
    /^(?:[^@]{1,64}[+._-])?(?:info|hello|hallo|hola|contact|contatti|kontakt|support|supporto|assistenza|help|helpdesk|service|servizio|servizioclienti|kundenservice|clienti|customer|customers|care|team|sales|marketing|admin|amministrazione|office|store|shop|payments?|pagamenti|members?|community|feedback|welcome)(?:[+._-][^@]{0,64})?@/i,
} as const satisfies Record<string, RegExp>;
