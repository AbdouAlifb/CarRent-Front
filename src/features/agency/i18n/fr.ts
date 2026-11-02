/** Public agency page (`/pages/agency/:agencyName`). */
export const fr = {
  loading: "Chargement de l'agence",
  'notFound.seoTitle': 'Agence introuvable',
  'notFound.title': 'Cette agence est introuvable',
  'notFound.text': 'Le lien est peut-être ancien. Cherchez un véhicule dans la ville de votre choix.',
  seoTitle: '{name} · location à {city}',
  seoDescription:
    '{name}, agence de location vérifiée à {city} : ses véhicules disponibles sur Cardnd, prix total affiché et paiement sécurisé.',
  verified: 'Agence vérifiée',
  since: 'Partenaire depuis {date}',
  responsiveness: 'Réactivité',
  rating: '{value} / 5',
  reviews: { one: '{count} avis de client', other: '{count} avis de clients' },
  fleet: 'Sa <serif>flotte</serif>',
  vehicles: { one: '{count} véhicule', other: '{count} véhicules' },
  empty: 'Aucun véhicule en ligne pour le moment',
} as const;
