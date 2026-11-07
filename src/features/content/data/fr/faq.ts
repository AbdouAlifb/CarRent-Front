/*
 * FAQ. The legacy `/pages/faq` page only held the template's lorem ipsum; the legacy FAQ texts are the about
 * page's (`fr.json › aboutUs.faqs`, first group) and the profile page's (`fr.json › Profile.faqs`, second
 * group), verbatim. Only the two group titles are new (the legacy blocks had no topic names). Conflicts with
 * the live product: Decision 88.
 */
import type { FaqContent } from '../types';

export const FAQ: FaqContent = {
  lead: 'Trouvez des réponses aux questions courantes sur la réservation et la location de voitures au Maroc.',
  groups: [
    {
      id: 'reservation',
      title: 'Réservation et location au Maroc',
      items: [
        {
          id: 'comment-reserver-une-voiture-au-maroc',
          q: 'Comment réserver une voiture au Maroc?',
          a: "Réserver une voiture au Maroc est facile. Choisissez le type de voiture, la durée, comparez les prix, réservez avec votre fournisseur préféré, fournissez les documents requis, signez le contrat de location, indiquez la date de prise en charge et c'est tout. Comprenez le processus de location de voiture, apportez un permis valide, une assurance voyage, une carte de crédit valide pour payer aux stations-service et conduisez vers différentes destinations avec des limites de vitesse fixes.",
        },
        {
          id: 'puis-je-modifier-prolonger-ou-annuler',
          q: 'Puis-je modifier, prolonger ou annuler ma réservation?',
          a: 'Vous pouvez annuler depuis « Mes voyages », selon la politique de remboursement affichée avant de réserver. Pour prolonger, faites une demande depuis « Mes voyages » ; pour modifier, contactez l’assistance.',
        },
        {
          id: 'est-il-sur-de-reserver-une',
          q: 'Est-il sûr de réserver une voiture au Maroc?',
          a: 'Oui, il est sûr de réserver une voiture au Maroc. Mais comme dans toute destination de voyage, soyez prudent et sécurisez vos affaires, soyez conscient de votre environnement. Suivez les règles et réglementations locales de circulation.',
        },
        {
          id: 'combien-ca-coute',
          q: 'Combien ça coûte?',
          a: "Le prix pour louer une voiture au Maroc dépend du type de voiture, de la durée et de l'emplacement. Sur Cardnd, vous comparez les modèles et le prix total s’affiche avant de réserver, frais de service compris.",
        },
        {
          id: 'quel-age-dois-je-avoir-pour',
          q: 'Quel âge dois-je avoir pour réserver une voiture au Maroc?',
          a: "Au Maroc, vous devez avoir au moins 21 ans pour réserver une voiture. Certains fournisseurs exigent 23 ans. Vérifiez les conditions de location pour chaque société avant de réserver. Comprenez le processus de location, les règles de circulation et préparez-vous à conduire à travers les montagnes de l'Atlas, les dunes de sable dans une voiture de luxe. Un permis de conduire international peut ne pas être requis.",
        },
        {
          id: 'quel-type-de-vehicule-choisir-pour',
          q: 'Quel type de véhicule choisir pour le Maroc?',
          a: "Pensez à vos besoins de voyage et choisissez la taille de véhicule qui convient à votre groupe lorsque vous voyagez au Maroc. Si votre voyage est des vacances en famille et que l'espace pour les bagages pose problème, envisagez de louer un véhicule 7 places ou un van.",
        },
        {
          id: 'ou-puis-je-acheter-une-assurance',
          q: 'Où puis-je acheter une assurance supplémentaire pour réduire la franchise?',
          a: "Cardnd ne vend pas d’assurance. La couverture et la franchise sont celles de l’agence : demandez-lui si elle propose une option pour réduire la franchise. Une telle option ne supprime pas la caution, prise par empreinte bancaire ou en espèces selon l’agence.",
        },
        {
          id: 'qu-est-ce-que-la-renonciation',
          q: "Qu'est-ce que la renonciation aux dommages causés par collision?",
          a: 'Si la perte ou les dommages au véhicule ne sont pas de la faute du conducteur ou du locataire, la renonciation aux dommages causés par collision / renonciation aux dommages avec franchise limite la responsabilité du client.',
        },
        {
          id: 'comment-puis-je-payer-ma-reservation',
          q: 'Comment puis-je payer ma réservation?',
          a: 'Selon le mode de paiement affiché au moment de réserver : il indique ce qui se règle en ligne par carte et ce qui se règle à l’agence. À la remise de la voiture, l’agence prend une caution par empreinte bancaire ou en espèces, selon l’agence.',
        },
      ],
    },
    {
      id: 'conditions',
      title: 'Conditions de location',
      items: [
        {
          id: 'quels-documents-sont-requis',
          q: 'Quels documents sont requis ?',
          a: "Carte d'identité ou passeport, permis de conduire valide depuis au moins 2 ans et carte bancaire au nom du conducteur (ou dépôt en espèces si l'agence l'autorise).",
        },
        {
          id: 'le-depot-de-garantie',
          q: 'Le dépôt de garantie est-il débité ?',
          a: "Non. Il est pris par empreinte bancaire ou en espèces, selon l’agence, et restitué après le retour si aucun dommage ni contravention n’est constaté.",
        },
        {
          id: 'kilometrage-et-carburant',
          q: 'Kilométrage et carburant',
          a: 'Le kilométrage inclus est indiqué sur chaque voiture ; sauf mention contraire, restitution avec le même niveau de carburant.',
        },
        {
          id: 'assurance-et-franchise',
          q: 'Assurance et franchise',
          a: "Couverture de base fournie par l'agence. Une franchise peut s'appliquer. Des options pour réduire la franchise peuvent être proposées.",
        },
        {
          id: 'annulation',
          q: 'Annulation',
          a: "Selon la politique de remboursement affichée avant de réserver.",
        },
        {
          id: 'conducteur-additionnel',
          q: 'Conducteur additionnel',
          a: 'Souvent possible avec permis valide ; peut entraîner des frais.',
        },
        {
          id: 'livraison-et-reprise',
          q: 'Livraison et reprise',
          a: "Possible quand l’agence livre, dans la ville de location (aéroport, hôtel, domicile). La voiture se rend au lieu de prise en charge. Les frais de livraison s’affichent avant de réserver.",
        },
        {
          id: 'modes-de-paiement',
          q: 'Modes de paiement',
          a: "Selon le mode de paiement affiché au moment de réserver. Les frais de service sont inclus dans le prix total affiché.",
        },
        {
          id: 'age-minimum',
          q: 'Âge minimum',
          a: 'En général 21 ans (variable selon modèle/agence).',
        },
      ],
    },
  ],
};
