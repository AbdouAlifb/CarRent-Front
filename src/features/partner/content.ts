import type { IconName } from '@/design-system';
import type { PartnerLead } from '@/services/domain';

/** Cities an agency can register in (legacy «Devenir partenaire» form). */
export const PARTNER_CITIES = [
  'Marrakech',
  'Casablanca',
  'Rabat',
  'Agadir',
  'Fès',
  'Tanger',
  'Nador',
  'Kénitra',
  'Essaouira',
  'Dakhla',
  'Tétouan',
  'Salé',
  'Témara',
  'Laâyoune',
  'Oujda',
  'Khénifra',
] as const;

/**
 * Agency types the backend accepts (`agencyType` enum `cars|bikes|both`): «Activités» stays hidden until the
 * server takes it (Decision 23); motos are sent as `bikes` by the http layer.
 */
export const PARTNER_TYPES: { value: PartnerLead['type']; label: string }[] = [
  { value: 'cars', label: 'Voitures' },
  { value: 'motos', label: 'Motos' },
];

export const MAX_PHONES = 3;

export const STEPS: { icon: IconName; stroke: number; title: string; text: string }[] = [
  {
    icon: 'user',
    stroke: 1.9,
    title: 'Inscrivez-vous',
    text: 'Indiquez les informations de votre agence (nom, localisation). Notre équipe examinera ensuite votre demande.',
  },
  {
    icon: 'car',
    stroke: 1.9,
    title: 'Ajoutez vos voitures',
    text: 'Après validation, renseignez la marque, le prix et les règles applicables pour chaque véhicule.',
  },
  {
    icon: 'check',
    stroke: 2.4,
    title: 'Finalisez',
    text: 'Une fois publiées, vos annonces peuvent commencer à recevoir et gérer des réservations.',
  },
];

export const REASONS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'lock',
    title: 'Demandes pré-autorisées',
    text: 'La carte du client est bloquée avant que la demande vous arrive, puis débitée quand vous acceptez.',
  },
  {
    icon: 'bolt',
    title: 'Vous choisissez',
    text: 'Acceptez les demandes qui vous conviennent. La première agence qui accepte obtient la réservation.',
  },
  {
    icon: 'qr',
    title: 'Remise sécurisée',
    text: 'Le client présente son bon QR et son code PIN au moment de la prise en charge.',
  },
  {
    icon: 'creditCard',
    title: 'Votre prix, votre caution',
    text: 'Vous fixez votre tarif et gérez la caution. Les frais de service Cardnd sont ajoutés au prix affiché au client.',
  },
];

export const FAQ: { q: string; a: string }[] = [
  {
    q: 'Qui fixe le prix de location ?',
    a: 'Vous fixez votre tarif journalier pour chaque véhicule. Les frais de service Cardnd sont ajoutés au prix affiché au client : votre part reste celle que vous avez définie.',
  },
  {
    q: 'Comment les réservations sont-elles attribuées ?',
    a: 'Chaque demande est envoyée aux agences vérifiées disponibles dans la ville. La première agence qui accepte obtient la réservation ; si vous laissez passer, les autres agences peuvent l’accepter.',
  },
  {
    q: 'Quand le client est-il débité ?',
    a: 'Sa carte est pré-autorisée au moment de la demande, puis débitée lorsque votre agence accepte. Si aucune agence n’accepte, la pré-autorisation est libérée.',
  },
  {
    q: 'Qui gère la caution ?',
    a: 'Votre agence, au moment de la prise en charge : empreinte bancaire ou espèces, selon vos règles.',
  },
  {
    q: 'Combien de temps pour être validé ?',
    a: 'Un chargé de partenariat examine votre dossier et vous contacte sous 2 jours ouvrés. Vous pourrez ensuite ajouter vos véhicules.',
  },
];

/**
 * The hero's sample request is an illustration of what an agency receives. Its agency share is an
 * example figure (the services expose no agency-side amount).
 */
export const SAMPLE_AGENCY_SHARE = 1040;
