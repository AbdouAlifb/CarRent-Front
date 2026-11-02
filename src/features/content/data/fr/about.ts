/*
 * About page, verbatim from the legacy catalogue `fr.json › aboutUs` (the page read its text from it).
 * The step numbers («1. », «2. »…) are drawn by the page's numbered list, so they are not repeated in the titles.
 * The legacy «facts» block was never rendered (commented out) and is not carried. Conflicts: Decision 88.
 */
import type { AboutContent } from '../types';

export const ABOUT: AboutContent = {
  eyebrow: 'À PROPOS DE NOTRE ENTREPRISE',
  title: 'Votre plateforme de location de voitures fiable',
  lead: "Nous transformons l'expérience de location de voitures en offrant une plateforme transparente et conviviale qui connecte les locataires avec des fournisseurs de véhicules de confiance. Notre mission est de rendre la location de voitures aussi simple et accessible que la réservation d'un hébergement.",
  tagline: 'Louez Mieux. Vivez Heureux.',
  body: 'Au cœur de notre mission, nous croyons en des transactions fluides, une communication honnête et l’autonomisation des utilisateurs grâce à un large choix de véhicules adaptés à leurs besoins spécifiques, où qu’ils se trouvent.',
  features: [
    'Tarification transparente sans frais cachés',
    'Options flexibles de prise en charge et de retour',
    "Support client 24/7 pour votre tranquillité d'esprit",
    'Locations vérifiées et évaluées par les clients',
  ],
  howItWorks: {
    title: 'Comment ça marche',
    steps: [
      { title: 'Choisissez votre voiture', text: 'Parmi tous nos choix, sélectionnez la voiture que vous aimez.' },
      {
        title: 'Lieu de prise en charge',
        text: 'Réservez votre voiture et choisissez où vous souhaitez la récupérer.',
      },
      { title: 'Profitez de vos vacances', text: 'Finalisez votre réservation et roulez en toute sécurité.' },
    ],
  },
  whyChooseUs: {
    title: 'Pourquoi nous choisir',
    reasons: [
      {
        title: 'Réservation simple et transparente',
        text: 'Réservez votre voiture en toute simplicité grâce à un processus clair et sans frais cachés.',
      },
      {
        title: 'Lieux de prise en charge pratiques',
        text: 'Choisissez parmi un vaste réseau de points de prise en charge, rendant la location accessible où que vous soyez.',
      },
      {
        title: 'Satisfaction et confiance client',
        text: "Profitez d'une expérience de location sécurisée et transparente avec un support réactif et des avis fiables.",
      },
    ],
  },
  faq: {
    title: 'Questions Fréquemment Posées',
    text: 'Trouvez des réponses aux questions courantes sur la réservation et la location de voitures au Maroc.',
  },
};
