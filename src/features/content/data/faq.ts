/*
 * Customer FAQ. Generic answers, consistent with the booking flow: card pre-authorised at the request,
 * charged when an agency confirms, deposit handled by the agency at pickup, refund schedule shown on
 * each vehicle page. The precise conditions are always those of the vehicle page and the terms.
 */
import type { IconName } from '@/design-system';

export interface FaqEntry {
  id: string;
  q: string;
  a: string;
}

export interface FaqGroup {
  id: string;
  title: string;
  icon: IconName;
  items: FaqEntry[];
}

export const FAQ_GROUPS: FaqGroup[] = [
  {
    id: 'reservation',
    title: 'Réservation',
    icon: 'calendar',
    items: [
      {
        id: 'reserver',
        q: 'Comment réserver un véhicule ?',
        a: 'Choisissez votre ville, vos dates et vos horaires, puis le modèle qui vous convient : le prix total s’affiche avant de réserver. Vous envoyez ensuite une demande, transmise aux agences vérifiées de la ville. La première agence qui confirme vous remet le véhicule.',
      },
      {
        id: 'apres-demande',
        q: 'Que se passe-t-il après ma demande ?',
        a: 'Vous suivez son statut dans Mes voyages. Dès qu’une agence confirme, vous êtes prévenu et votre bon de réservation (QR code, numéro de réservation et code PIN) vous est envoyé par e-mail.',
      },
      {
        id: 'livraison',
        q: 'Puis-je me faire livrer le véhicule ?',
        a: 'Certaines agences proposent la livraison à l’adresse de votre choix. Lorsque c’est le cas, l’option apparaît sur la page du véhicule et au moment du paiement, avec ses frais éventuels.',
      },
      {
        id: 'prise-en-charge',
        q: 'Que dois-je présenter à la prise en charge ?',
        a: 'Votre bon de réservation, votre permis de conduire et une pièce d’identité. Les conditions de l’agence (âge minimum, ancienneté du permis, carburant…) sont indiquées sur la page du véhicule.',
      },
    ],
  },
  {
    id: 'paiement',
    title: 'Paiement',
    icon: 'creditCard',
    items: [
      {
        id: 'debit',
        q: 'Quand ma carte est-elle débitée ?',
        a: 'Au moment de votre demande, votre carte est pré-autorisée : le montant est réservé, mais pas débité. Il n’est débité que lorsqu’une agence confirme votre réservation.',
      },
      {
        id: 'prix-final',
        q: 'Le prix affiché est-il le prix final ?',
        a: 'Oui : le prix total s’affiche avant de réserver, frais de service compris. Les options que vous ajoutez, comme la livraison, apparaissent clairement avant le paiement. Selon l’agence, une partie peut être réglée en ligne et le solde à la prise en charge : la répartition est toujours indiquée avant de payer.',
      },
      {
        id: 'caution',
        q: 'Comment fonctionne la caution ?',
        a: 'La caution est gérée directement par l’agence au moment de la prise en charge, par empreinte bancaire ou en espèces selon ses règles. Son montant est indiqué sur la page du véhicule ; elle vous est restituée au retour du véhicule, selon les conditions de l’agence.',
      },
      {
        id: 'devise',
        q: 'Dans quelle devise suis-je débité ?',
        a: 'Les prix peuvent s’afficher en euros ou en dollars à titre indicatif. Le débit est effectué en dirhams (MAD), au taux fixé au moment du paiement.',
      },
    ],
  },
  {
    id: 'annulation',
    title: 'Annulation',
    icon: 'clock',
    items: [
      {
        id: 'annuler',
        q: 'Comment annuler une réservation ?',
        a: 'Ouvrez la réservation depuis Mes voyages et choisissez « Annuler ». Le montant remboursé dépend du moment où vous annulez, selon l’échéancier du véhicule.',
      },
      {
        id: 'montant-rembourse',
        q: 'Combien me sera-t-il remboursé ?',
        a: 'Chaque véhicule a son propre échéancier de remboursement. Il est affiché sur sa page, dans la rubrique « Politiques », avant que vous réserviez, puis rappelé dans votre réservation.',
      },
      {
        id: 'aucune-agence',
        q: 'Et si aucune agence ne confirme ma demande ?',
        a: 'Votre carte n’est pas débitée : la pré-autorisation est libérée. Le délai d’apparition sur votre compte dépend de votre banque. Vous pouvez alors choisir un autre véhicule ou d’autres dates.',
      },
      {
        id: 'modifier',
        q: 'Puis-je modifier mes dates ou mes horaires ?',
        a: 'Écrivez à l’assistance par chat ou sur WhatsApp : nous vérifions avec l’agence si le changement est possible et vous indiquons ses éventuelles conséquences sur le prix.',
      },
    ],
  },
  {
    id: 'compte',
    title: 'Compte',
    icon: 'user',
    items: [
      {
        id: 'creer-compte',
        q: 'Dois-je créer un compte pour réserver ?',
        a: 'Oui. Votre compte vous permet de suivre vos demandes, de retrouver vos bons de réservation et d’échanger avec l’assistance. Vous pouvez vous inscrire avec votre adresse e-mail ou votre compte Google.',
      },
      {
        id: 'mot-de-passe',
        q: 'J’ai oublié mon mot de passe.',
        a: 'Sur l’écran de connexion, choisissez « Mot de passe oublié » et saisissez votre adresse e-mail : vous recevrez un lien pour en définir un nouveau.',
      },
      {
        id: 'infos',
        q: 'Comment modifier mes informations ?',
        a: 'Dans Profil, la rubrique Informations personnelles permet de mettre à jour votre nom, votre téléphone et votre e-mail. La langue et la devise d’affichage se règlent dans Langue et devise.',
      },
      {
        id: 'assistance',
        q: 'Comment contacter l’assistance ?',
        a: 'Notre équipe répond 24 h/24, 7 j/7, par le chat de l’application (Messages) et sur WhatsApp. Pour une demande non urgente, vous pouvez aussi utiliser le formulaire de la page Assistance.',
      },
    ],
  },
];
