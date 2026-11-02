/*
 * French legal texts, verbatim from the legacy site (production branch, 2026-10-17).
 * Terms: `termscondition.tsx` (hard-coded French). Privacy: catalogue `fr.json › privacy`.
 * Both need the owner's sign-off before launch (Decision 87); the conflicts with the live product are listed there.
 */
import type { LegalDocument } from '../types';

/**
 * «Politiques Client B2C» (CARDND-LEGAL-CLIENT-2026-001, version 1.3, mars 2026): the legacy terms page
 * (`termscondition.tsx`), verbatim, with its anchors (`doc-a`, `art-1`…) and contents. The legacy page had no
 * English version. Owner sign-off pending (Decision 87).
 */
export const TERMS: LegalDocument = {
  badge: 'Document public · Référence CARDND-LEGAL-CLIENT-2026-001',
  title: 'Politiques Client B2C',
  subtitle:
    "Conditions Générales d'Utilisation, Politique de Confidentialité, Consentement Marketing et Politique d'Annulation",
  updated: 'Dernière mise à jour : Mars 2026 — Version 1.3',
  audience: 'Audience : Clients B2C',
  tocTitle: 'Sommaire',
  pdf: {
    href: '/assets/cardnd-politiques-client-b2c.pdf',
    filename: 'CarDND-Politiques-Client-B2C.pdf',
    label: 'Télécharger le PDF',
  },
  toc: [
    { id: 'doc-a', label: 'Document A — CGU', part: true },
    { id: 'art-1', num: '1', label: 'Ce que fait CarDND' },
    { id: 'art-2', num: '2', label: 'Votre compte' },
    { id: 'art-3', num: '3', label: 'Réservation & paiement' },
    { id: 'art-4', num: '4', label: 'Annulations & remboursements' },
    { id: 'art-5', num: '5', label: 'Location de véhicules' },
    { id: 'art-6', num: '6', label: 'Responsabilités' },
    { id: 'art-7', num: '7', label: 'Notifications système' },
    { id: 'art-8', num: '8', label: 'Évolution de la plateforme' },
    { id: 'doc-b', label: 'Document B — Confidentialité', part: true },
    { id: 'art-9', num: '9', label: 'Données collectées' },
    { id: 'art-10', num: '10', label: 'Utilisation des données' },
    { id: 'art-11', num: '11', label: 'Hébergement & sécurité' },
    { id: 'art-12', num: '12', label: 'Vos droits' },
    { id: 'art-13', num: '13', label: 'Droit applicable' },
    { id: 'doc-c', label: 'Document C — Consentement', part: true },
    { id: 'annexe-a', label: 'Annexe A — Annulations', part: true },
  ],
  parts: [
    {
      id: 'doc-a',
      badge: 'A',
      title: "Conditions Générales d'Utilisation Client",
      subtitle: "Règles applicables à l'utilisation de la plateforme, aux réservations, paiements et annulations",
      sections: [
        {
          id: 'art-1',
          num: '1',
          title: 'Ce que fait CarDND',
          blocks: [
            {
              type: 'p',
              text: "CarDND est une place de marché numérique qui met en relation des prestataires de services et des clients au Maroc. Aujourd'hui, CarDND propose la location de véhicules. La plateforme peut s'élargir à d'autres services : bien-être et spa, voyages et séjours, activités de loisirs.",
            },
            {
              type: 'list',
              items: [
                'CarDND ne fournit pas le service lui-même. Chaque prestation est délivrée par un prestataire partenaire indépendant.',
                'CarDND facilite la mise en relation, sécurise le parcours de paiement lorsque ce mode est disponible, et fournit un support de premier niveau.',
                'Votre contrat de service est conclu avec le prestataire concerné, et non avec CarDND.',
                "CarDND agit comme plateforme de mise en relation et d'intermédiation commerciale, sans qualité de loueur ni de partie au contrat de location.",
              ],
            },
            {
              type: 'callout',
              text: "Quand de nouvelles catégories de services sont ajoutées, les présentes CGU s'appliquent automatiquement. Si un service nécessite des conditions particulières, elles vous seront présentées au moment de la réservation et prévaudront en cas de contradiction.",
            },
          ],
        },
        {
          id: 'art-2',
          num: '2',
          title: 'Votre compte',
          blocks: [
            {
              type: 'p',
              text: 'Pour utiliser CarDND, vous devez créer un compte avec des informations exactes, complètes et à jour. Vous êtes responsable de votre mot de passe et de toute activité réalisée depuis votre compte. Si vous suspectez un accès non autorisé, contactez CarDND immédiatement.',
            },
            {
              type: 'p',
              text: "Les conditions d'éligibilité varient selon le service réservé. Pour la location de véhicules, elles peuvent notamment inclure un âge minimum, une ancienneté minimale du permis de conduire et la présentation de documents justificatifs. Ces conditions sont affichées sur la page du service ou de l'offre concernée.",
            },
          ],
        },
        {
          id: 'art-3',
          num: '3',
          title: 'Réservation et paiement',
          blocks: [
            {
              type: 'sub',
              title: '3.1 Comment ça marche',
              blocks: [
                {
                  type: 'p',
                  text: "Vous choisissez un service, un prestataire, des dates et, selon le service, un lieu de prise en charge ou d'exécution. Deux modes de paiement peuvent être proposés selon l'offre :",
                },
                {
                  type: 'list',
                  items: [
                    '**Paiement en ligne :** carte bancaire via NAPS, avec 3D Secure lorsque requis. Le montant peut être autorisé ou bloqué sur votre carte. La capture définitive intervient après confirmation de disponibilité par le prestataire.',
                    "**Paiement sur place :** vous réglez directement le prestataire selon les conditions indiquées dans l'offre.",
                  ],
                },
                {
                  type: 'table',
                  head: ['Étape', 'Déroulement (paiement en ligne)'],
                  rows: [
                    ['1', 'Le client initie le paiement.'],
                    ['2', 'Le montant est autorisé ou mis en attente sur la carte.'],
                    ['3', 'Le prestataire confirme la disponibilité.'],
                    ['4', 'CarDND capture le paiement et confirme définitivement la réservation.'],
                    [
                      '5',
                      "Si le prestataire refuse ou ne répond pas, l'autorisation est annulée/libérée. Le délai d'apparition peut varier selon la banque.",
                    ],
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '3.2 Prix et commission',
              blocks: [
                {
                  type: 'p',
                  text: "Les prix affichés sont TTC, sauf mention contraire. Le prix inclut la commission d'intermédiation prélevée par CarDND. Cette commission n'apparaît pas comme frais supplémentaire : le prix affiché est le prix à payer, **sans frais cachés**.",
                },
              ],
            },
            {
              type: 'sub',
              title: '3.3 Confirmation et reçu',
              blocks: [
                {
                  type: 'p',
                  text: "Lorsque le paiement en ligne est capturé après confirmation du prestataire, vous recevez une confirmation de réservation et, le cas échéant, un reçu électronique. Si l'autorisation est annulée avant capture, aucun paiement définitif n'est encaissé par CarDND.",
                },
              ],
            },
          ],
        },
        {
          id: 'art-4',
          num: '4',
          title: 'Annulations et remboursements',
          blocks: [
            {
              type: 'sub',
              title: '4.1 Principe général',
              blocks: [
                {
                  type: 'p',
                  text: "CarDND est une plateforme multi-services. Chaque catégorie de service dispose de sa propre politique d'annulation. La politique applicable à votre réservation vous est clairement présentée avant confirmation et/ou paiement.",
                },
              ],
            },
            {
              type: 'sub',
              title: '4.2 Annulation gratuite avant le début du service',
              blocks: [
                {
                  type: 'p',
                  text: "Pour la location de véhicules, le client peut annuler **sans frais** lorsque l'annulation intervient au moins **24 heures** avant la date et l'heure prévues de prise en charge. En dessous de ce délai, la politique d'annulation spécifique au véhicule s'applique (affichée avant confirmation).",
                },
              ],
            },
            {
              type: 'sub',
              title: '4.3 Politique spécifique par catégorie',
              blocks: [
                {
                  type: 'p',
                  text: "Consultez l'Annexe A pour la politique détaillée de chaque service disponible. La politique applicable est toujours affichée au checkout, avant confirmation et/ou paiement.",
                },
              ],
            },
            {
              type: 'sub',
              title: '4.4 Remboursements',
              blocks: [
                {
                  type: 'p',
                  text: "Les remboursements sont effectués sur le même moyen de paiement, dans un délai indicatif de **5 à 10 jours ouvrables** après validation. Ce délai peut varier selon la banque ou le prestataire de paiement. En cas d'annulation par le prestataire, le client reçoit un remboursement intégral.",
                },
              ],
            },
          ],
        },
        {
          id: 'art-5',
          num: '5',
          title: 'Conditions spécifiques à la location de véhicules',
          blocks: [
            {
              type: 'sub',
              title: '5.1 Documents et éligibilité',
              blocks: [
                {
                  type: 'list',
                  items: [
                    "Le client doit présenter les documents demandés : pièce d'identité nationale ou passeport, permis de conduire valide, et tout document complémentaire indiqué dans l'offre.",
                    'Clients marocains : CIN et permis de conduire.',
                    'Clients non marocains : passeport et permis de conduire. Un permis international peut être demandé selon la nationalité ou les conditions du prestataire.',
                    "L'âge minimum, l'ancienneté minimale du permis et les conditions d'éligibilité sont définis par le prestataire et affichés sur l'offre.",
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '5.2 Caution (franchise) et garanties',
              blocks: [
                {
                  type: 'p',
                  text: "Une caution peut être exigée par le prestataire. Son montant, son mode de remise et ses conditions de restitution sont indiqués sur l'offre ou communiqués avant la confirmation. La caution couvre notamment les dommages, franchises d'assurance, retards, contraventions, frais de nettoyage exceptionnel, frais de carburant manquant, péages et stationnements.",
                },
                {
                  type: 'callout',
                  text: "Sauf mention contraire, la caution est gérée directement par le prestataire partenaire. CarDND n'encaisse pas et ne conserve pas la caution.",
                },
              ],
            },
            {
              type: 'sub',
              title: '5.3 Prise en charge et restitution',
              blocks: [
                {
                  type: 'list',
                  items: [
                    "Le client doit respecter la date, l'heure et le lieu de prise en charge et de restitution convenus.",
                    "Un état du véhicule peut être réalisé au départ et au retour. Vérifiez l'état du véhicule et signalez toute anomalie avant le départ.",
                    'Tout retard de restitution peut entraîner des frais supplémentaires.',
                    'Toute prolongation doit être demandée avant la fin de la réservation et reste soumise à la disponibilité du véhicule.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '5.4 Carburant, kilométrage et utilisation',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'La politique carburant est celle indiquée par le prestataire. À défaut, le véhicule doit être restitué avec un niveau équivalent à celui constaté au départ.',
                    'Si un kilométrage limité est indiqué, tout dépassement peut être facturé selon le tarif applicable.',
                    'Le véhicule doit être utilisé de manière normale, prudente et conforme au Code de la route.',
                    "Il est interdit d'utiliser le véhicule pour des activités illicites, courses, compétitions, sous-location, transport non autorisé ou usage hors route (sauf autorisation explicite du prestataire).",
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '5.5 Accidents, pannes, amendes et dommages',
              blocks: [
                {
                  type: 'list',
                  items: [
                    "En cas d'accident, panne, vol ou incident, contactez immédiatement le prestataire et le support CarDND.",
                    'Ne réalisez pas de réparation par vous-même sans accord du prestataire, sauf urgence absolue.',
                    "En cas d'accident, coopérez avec le prestataire pour établir les documents nécessaires (constat).",
                    'Les amendes, péages, stationnements et frais résultant de votre utilisation restent à votre charge.',
                  ],
                },
                {
                  type: 'p',
                  text: "La gestion technique, contractuelle et assurantielle du véhicule relève du prestataire partenaire. CarDND peut accompagner le client dans les échanges mais ne se substitue pas au prestataire ou à l'assureur pour les dommages, franchises ou retenues de caution.",
                },
              ],
            },
          ],
        },
        {
          id: 'art-6',
          num: '6',
          title: 'Responsabilités',
          blocks: [
            {
              type: 'p',
              text: "CarDND s'engage à référencer des prestataires vérifiés, à faciliter la mise en relation, à fournir un support de premier niveau et à sécuriser les paiements en ligne lorsque ce mode est disponible.",
            },
            {
              type: 'list',
              items: [
                'La qualité du service, sa conformité et sa bonne exécution relèvent du prestataire.',
                'Les dommages, franchises, cautions et conditions opérationnelles sont régis par les conditions du prestataire.',
                "CarDND facilite la résolution des litiges mais ne se substitue pas au prestataire dans l'exécution du service.",
                "Le contrat de location, la remise du véhicule, l'assurance, la gestion des dommages, les accidents et les amendes relèvent du prestataire concerné.",
              ],
            },
          ],
        },
        {
          id: 'art-7',
          num: '7',
          title: 'Notifications système',
          blocks: [
            {
              type: 'p',
              text: 'En utilisant CarDND, vous acceptez de recevoir les communications nécessaires au fonctionnement du service :',
            },
            {
              type: 'list',
              items: [
                'Confirmations de réservation et rappels.',
                'Mises à jour de statut : disponibilité, modification, annulation.',
                "Notifications de paiement, reçus, remboursements ou libération d'autorisation bancaire.",
                'Alertes de sécurité : connexion inhabituelle, mot de passe modifié.',
                'Messages de support en réponse à vos demandes.',
              ],
            },
            {
              type: 'callout',
              text: 'Ces notifications ne sont pas du marketing. Elles sont indispensables au fonctionnement de votre compte et de vos réservations et ne peuvent pas être désactivées.',
            },
          ],
        },
        {
          id: 'art-8',
          num: '8',
          title: 'Évolution de la plateforme',
          blocks: [
            {
              type: 'p',
              text: "CarDND peut ajouter de nouvelles catégories de services à tout moment. Les présentes CGU s'appliquent à tous les services proposés. Si un nouveau service nécessite des conditions spécifiques (éligibilité, politique d'annulation, règles particulières), celles-ci seront affichées au moment de la réservation.",
            },
          ],
        },
      ],
    },
    {
      id: 'doc-b',
      badge: 'B',
      title: 'Politique de Confidentialité Client',
      subtitle: 'Établie en référence à la Loi n° 09-08 relative à la protection des données personnelles',
      sections: [
        {
          id: 'art-9',
          num: '9',
          title: 'Données que nous collectons',
          blocks: [
            {
              type: 'table',
              head: ['Donnée', 'Pourquoi', 'Conservation indicative'],
              rows: [
                [
                  'Nom, prénom, email, téléphone',
                  'Compte, contact, confirmation de réservation, support',
                  'Durée du compte + 3 ans',
                ],
                [
                  "Pièce d'identité, permis de conduire, passeport",
                  "Vérification d'éligibilité, contrôles de sécurité, exécution de la réservation",
                  'Durée du compte + 3 ans, sauf obligation différente',
                ],
                [
                  'Données de paiement',
                  'Traitement via NAPS ou prestataire de paiement sécurisé',
                  'Numéro complet non conservé par CarDND',
                ],
                [
                  'Historique de réservations',
                  'Suivi, support, litiges, amélioration du service',
                  'Durée du compte + 5 ans',
                ],
                [
                  'Adresse IP, données de navigation et logs',
                  'Sécurité, prévention de fraude, diagnostic technique',
                  '12 mois sauf nécessité de sécurité ou obligation légale',
                ],
              ],
            },
          ],
        },
        {
          id: 'art-10',
          num: '10',
          title: 'Utilisation de vos données',
          blocks: [
            {
              type: 'list',
              items: [
                'Exécuter votre réservation et traiter votre paiement.',
                'Vérifier votre identité et votre éligibilité au service réservé.',
                'Vous envoyer les notifications système nécessaires au fonctionnement du service.',
                'Améliorer la plateforme via des statistiques et analyses internes.',
                'Répondre à vos demandes de support et gérer les litiges.',
                'Prévenir la fraude, les abus et les incidents de sécurité.',
              ],
            },
            {
              type: 'callout',
              text: "CarDND ne vend pas vos données personnelles. Vos informations sont partagées uniquement avec le prestataire concerné, les prestataires techniques, les prestataires de paiement, ou les autorités compétentes lorsque la loi l'exige.",
            },
          ],
        },
        {
          id: 'art-11',
          num: '11',
          title: 'Hébergement et sécurité',
          blocks: [
            {
              type: 'p',
              text: "Les données sont hébergées au Maroc, conformément aux exigences applicables à la plateforme et aux paiements. CarDND met en place des mesures techniques et organisationnelles raisonnables : chiffrement en transit, contrôles d'accès, journalisation des accès sensibles et protection des documents transmis.",
            },
            {
              type: 'p',
              text: "CarDND effectue, le cas échéant, les déclarations, demandes d'autorisation ou formalités requises auprès de la CNDP lorsque le traitement concerné l'exige.",
            },
          ],
        },
        {
          id: 'art-12',
          num: '12',
          title: 'Vos droits',
          blocks: [
            { type: 'p', text: 'Conformément à la Loi n° 09-08, vous pouvez demander à :' },
            {
              type: 'list',
              items: [
                'Accéder à vos données personnelles.',
                'Rectifier vos données si elles sont inexactes ou incomplètes.',
                'Demander leur suppression, sous réserve des obligations légales, comptables, contractuelles ou de sécurité.',
                'Vous opposer au traitement de vos données à des fins de prospection commerciale.',
              ],
            },
            {
              type: 'callout',
              text: 'Contact : **privacy@cardnd.com** — Délai de réponse indicatif : 30 jours. Vous pouvez également adresser une réclamation à la CNDP.',
            },
          ],
        },
        {
          id: 'art-13',
          num: '13',
          title: 'Droit applicable',
          blocks: [
            {
              type: 'p',
              text: 'Les présentes conditions sont régies par le **droit marocain**. Les tribunaux compétents sont ceux de **Casablanca**, sauf disposition impérativement applicable différente. Les clients bénéficient, le cas échéant, de la protection prévue par la Loi n° 31-08 relative à la protection du consommateur.',
            },
          ],
        },
      ],
    },
    {
      id: 'doc-c',
      badge: 'C',
      title: 'Consentement aux communications commerciales',
      subtitle: 'Case séparée, pré-décochée — opt-in uniquement',
      sections: [
        {
          blocks: [
            {
              type: 'p',
              text: 'En cochant la case dédiée lors de la création de compte, vous autorisez CarDND à vous envoyer :',
            },
            {
              type: 'list',
              items: [
                'Des offres promotionnelles et codes de réduction sur les services CarDND.',
                'Des newsletters avec idées, destinations, conseils et nouveautés.',
                'Des offres de partenaires sélectionnés par CarDND lorsque cela est applicable.',
              ],
            },
          ],
        },
        {
          title: "Ce qui n'est PAS concerné par ce consentement",
          minor: true,
          blocks: [
            {
              type: 'p',
              text: 'Les communications suivantes vous seront envoyées même sans consentement marketing, car elles sont nécessaires au fonctionnement du service :',
            },
            {
              type: 'list',
              items: [
                'Confirmations de réservation.',
                'Rappels de prise en charge et de restitution.',
                "Reçus de paiement, notifications de remboursement ou libération d'autorisation bancaire.",
                'Messages de support.',
                'Alertes de sécurité du compte.',
              ],
            },
          ],
        },
        {
          title: 'Votre contrôle',
          minor: true,
          blocks: [
            { type: 'p', text: 'Vous pouvez retirer votre consentement à tout moment via :' },
            {
              type: 'list',
              items: [
                'Le lien « Se désabonner » en bas de chaque email promotionnel.',
                'Les paramètres du compte, rubrique Notifications ou Marketing.',
              ],
            },
            {
              type: 'callout',
              text: 'Le retrait du consentement ne bloque pas les communications système nécessaires au fonctionnement de votre compte ou de vos réservations.',
            },
          ],
        },
      ],
    },
    {
      id: 'annexe-a',
      badge: 'A1',
      title: "Annexe A — Politiques d'Annulation par catégorie",
      subtitle: 'La politique applicable est affichée au checkout avant confirmation de la réservation',
      sections: [
        {
          num: 'A1',
          title: 'Location de véhicules',
          blocks: [
            {
              type: 'p',
              text: "Cette politique s'applique à toute réservation de véhicule (voiture, moto ou autre véhicule disponible sur CarDND).",
            },
            {
              type: 'table',
              head: ["Moment de l'annulation", "Frais d'annulation", 'Remboursement'],
              rows: [
                [
                  'Au moins 24h avant la prise en charge',
                  'Aucun',
                  "Remboursement intégral ou libération de l'autorisation bancaire",
                ],
                [
                  'Moins de 24h avant la prise en charge',
                  '1,5 × tarif journalier',
                  "Montant total moins les frais d'annulation",
                ],
                ['Non-présentation (no-show)', '1,5 × tarif journalier', "Montant total moins les frais d'annulation"],
                [
                  'Annulation par le prestataire',
                  'Aucun frais pour le client',
                  'Remboursement intégral. Geste commercial possible à la discrétion de CarDND.',
                ],
              ],
            },
            {
              type: 'example',
              label: 'Exemple concret',
              lines: [
                'Vous réservez une voiture à **350 MAD/jour** pour 5 jours (total : **1 750 MAD**) et vous annulez **12 heures** avant la prise en charge.',
                "Frais d'annulation : 1,5 × 350 = **525 MAD**.",
                'Remboursement : 1 750 − 525 = **1 225 MAD**.',
              ],
            },
          ],
        },
        {
          num: 'A2',
          title: 'Bien-être & Spa',
          blocks: [
            {
              type: 'pending',
              text: "Politique à définir au lancement du service — sera complétée lors de l'ajout de la catégorie Bien-être & Spa à la plateforme.",
            },
          ],
        },
        {
          num: 'A3',
          title: 'Voyages & Séjours',
          blocks: [
            {
              type: 'pending',
              text: "Politique à définir au lancement du service — sera complétée lors de l'ajout de la catégorie Voyages & Séjours. Tiendra compte des délais propres au secteur (hôtels, billets, packages).",
            },
          ],
        },
      ],
    },
  ],
  footnote:
    "Ce document présente les conditions d'utilisation de CarDND Version 1.3 — Mars 2026. Il ne remplace pas le contrat de location spécifique conclu entre vous et le prestataire pour une réservation donnée. Pour toute question : **support@cardnd.com**",
};

/**
 * «Politique de Confidentialité» (5 août 2026): the legacy privacy page (`privacypolicy.tsx`, text from
 * `fr.json › privacy`), sections in the page's order (online payment is §7), anchors `section-N` kept.
 */
export const PRIVACY: LegalDocument = {
  badge: 'Document public · Conformité Loi 09-08',
  title: 'Politique de Confidentialité',
  subtitle:
    'Comment Cardnd collecte, utilise et protège vos données personnelles — y compris vos paiements par carte, traités par Stripe et jamais stockés sur nos serveurs.',
  updated: 'Dernière mise à jour : 5 août 2026',
  audience: 'Clients & visiteurs Cardnd',
  tocTitle: 'Sommaire',
  chip: { label: 'Paiement sécurisé — Stripe, PCI-DSS Niveau 1', href: '#section-7' },
  parts: [
    {
      sections: [
        {
          id: 'section-1',
          num: '1',
          title: 'Qui nous sommes & périmètre',
          blocks: [
            {
              type: 'p',
              text: 'Cardnd est une plateforme qui met en relation des locataires (Clients) et des agences de location indépendantes (Agences) au Maroc. Nous agissons en tant qu’intermédiaire pour faciliter les annonces, les réservations, la messagerie et les paiements. La présente politique explique quelles données personnelles nous collectons, comment nous les utilisons, avec qui nous les partageons et vos droits selon la loi marocaine 09-08.',
            },
          ],
        },
        {
          id: 'section-2',
          num: '2',
          title: 'Données collectées',
          blocks: [
            {
              type: 'list',
              items: [
                'Compte & profil : nom, e-mail, téléphone, empreinte du mot de passe, langue, ville.',
                'Identité & conduite : carte d’identité/passeport, permis de conduire (présentés à l’agence lors du retrait).',
                'Réservation & location : véhicule choisi, dates/heures, lieux de retrait/retour, options, prix, dépôt.',
                'Paiements : données de transaction (montant, devise, statut, identifiants de paiement Stripe) ; les données de carte sont saisies et traitées directement par Stripe — nous ne conservons jamais le numéro de carte complet ni le cryptogramme CVC (voir la section 7).',
                'Communications : messages, tickets de support, avis/évaluations.',
                'Appareil & analytics : adresse IP, appareil/navigateur, version de l’app, événements d’usage, pages de provenance (ex. Google Analytics, Meta Pixel).',
                'Localisation (optionnelle) : ville choisie ou géolocalisation approximative basée sur l’IP pour améliorer la recherche.',
              ],
            },
          ],
        },
        {
          id: 'section-3',
          num: '3',
          title: 'Sources des données',
          blocks: [
            {
              type: 'list',
              items: [
                'Vous : informations fournies lors de la création de compte, de la réservation, du chat ou des demandes de support.',
                'Collecte automatique : cookies, stockage local, SDKs et journaux serveurs.',
                'Tiers : prestataires de paiement, outils anti-fraude et Agences (ex. confirmation de retrait/retour).',
              ],
            },
          ],
        },
        {
          id: 'section-4',
          num: '4',
          title: 'Finalités & bases légales',
          blocks: [
            {
              type: 'list',
              items: [
                'Fournir et améliorer la plateforme : exécuter les réservations, traiter les paiements, assurer le support (contrat).',
                'Sécurité & lutte contre la fraude : vérifier l’identité, détecter les abus, sécuriser les comptes (intérêts légitimes/obligations légales).',
                'Communications : e-mails/SMS transactionnels, notifications de service (contrat/intérêts légitimes).',
                'Marketing avec consentement : actualités et offres (consentement, désinscription possible à tout moment).',
                'Conformité : fiscalité, comptabilité, demandes légales des autorités compétentes (obligation légale).',
              ],
            },
          ],
        },
        {
          id: 'section-5',
          num: '5',
          title: 'Utilisation de vos données',
          blocks: [
            {
              type: 'list',
              items: [
                'Créer/maintenir les comptes, authentifier les utilisateurs et sécuriser les sessions.',
                'Permettre les annonces, la tarification, la recherche, le paiement, les dépôts et les remboursements.',
                'Partager les informations nécessaires à l’Agence choisie pour la remise du véhicule.',
                'Fournir l’assistance via le chat intégré et l’e-mail, y compris en cas de litige.',
                'Analyser l’usage, corriger les bugs et améliorer les performances et l’UX.',
              ],
            },
          ],
        },
        {
          id: 'section-6',
          num: '6',
          title: 'Partage & destinataires',
          blocks: [
            {
              type: 'list',
              items: [
                'Agences : reçoivent les détails de réservation, de conducteur et de contact pour préparer le véhicule et vérifier les documents.',
                'Prestataire de paiement : Stripe, pour gérer les pré-autorisations, encaissements, remboursements et contrôles anti-fraude (voir la section 7).',
                'Outils analytics & marketing : données agrégées/limitées pour la mesure (ex. Google Analytics, Meta Pixel).',
                'Cloud & infrastructure : hébergement, stockage, CDN, e-mail transactionnel, journalisation.',
                'Forces de l’ordre/autorités : lorsque la loi l’exige.',
              ],
            },
          ],
        },
        {
          id: 'section-7',
          num: '7',
          title: 'Paiement en ligne, données bancaires & Stripe',
          key: true,
          blocks: [
            {
              type: 'intro',
              text: 'Cardnd propose le paiement en ligne sécurisé par carte bancaire. Les paiements sont traités par Stripe, prestataire de services de paiement certifié PCI-DSS Niveau 1 — le plus haut niveau de certification de l’industrie des cartes de paiement. Cardnd n’héberge, ne traite et ne conserve jamais le numéro complet de votre carte.',
            },
            {
              type: 'sub',
              title: '7.1 Qui traite votre paiement',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Le traitement des paiements par carte est assuré par Stripe (Stripe, Inc. et ses entités affiliées, dont Stripe Payments Europe, Ltd.).',
                    'Stripe agit comme responsable de traitement indépendant pour les données de paiement qu’il collecte, et comme sous-traitant de Cardnd pour l’exécution de la transaction.',
                    'Stripe est certifié PCI-DSS Niveau 1 (Service Provider Level 1) et prend en charge l’authentification forte du client (3-D Secure / SCA).',
                    'Le compte marchand utilisé pour l’encaissement est détenu par VCTRUM INC. (Canada), entité qui opère la plateforme Cardnd ; les fonds sont réglés au Canada.',
                    'Politique de confidentialité de Stripe : https://stripe.com/privacy',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.2 Données bancaires : ce que nous voyons, ce que nous ne voyons pas',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Les informations de votre carte (numéro, date d’expiration, cryptogramme CVC) sont saisies dans un champ de paiement chiffré et hébergé par Stripe — Stripe Elements sur le site web, Stripe PaymentSheet dans l’application mobile.',
                    'Ces informations sont transmises directement à Stripe et ne transitent jamais par les serveurs de Cardnd.',
                    'Cardnd ne stocke JAMAIS : le numéro de carte complet (PAN), le cryptogramme visuel (CVC/CVV), ni votre code confidentiel.',
                    'Cardnd conserve uniquement : l’identifiant de transaction Stripe (PaymentIntent), l’identifiant du débit, le montant, la devise, le taux de change appliqué, le statut du paiement, les horodatages et, le cas échéant, l’identifiant du remboursement — le tout rattaché à votre réservation.',
                    'Toutes les communications sont chiffrées en transit (TLS/HTTPS).',
                    'L’authentification forte 3-D Secure, lorsqu’elle est demandée, est réalisée par votre banque : Cardnd n’a jamais accès à vos identifiants bancaires.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.3 Comment se déroule le paiement : pré-autorisation, puis débit',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Au moment de la réservation, votre carte est PRÉ-AUTORISÉE : le montant est bloqué (empreinte bancaire), mais aucune somme n’est prélevée.',
                    'Votre demande est ensuite transmise aux agences de location partenaires pour acceptation.',
                    'Le débit n’intervient QUE lorsqu’une agence confirme votre réservation : la pré-autorisation est alors capturée et le montant est réellement prélevé.',
                    'Si aucune agence ne confirme, ou si la réservation est refusée ou annulée avant confirmation, la pré-autorisation est libérée et vous n’êtes jamais débité.',
                    'Le montant exact prélevé, la devise et, le cas échéant, le solde restant à régler sur place vous sont affichés avant la validation du paiement.',
                    'Une fois la réservation confirmée, vous recevez un e-mail de confirmation accompagné de votre bon de réservation (code et QR code).',
                    'Si un paiement échoue, la réservation reste en attente de paiement et vous pouvez réessayer ; une réservation demeurée impayée est automatiquement abandonnée après un court délai.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.4 Devises et conversion',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Le prix de référence est exprimé en dirhams marocains (MAD). Vous pouvez choisir d’être débité en MAD, EUR ou USD.',
                    'Lorsqu’une devise autre que le MAD est choisie, le montant est converti au taux appliqué par Cardnd au moment du paiement ; ce taux inclut une marge de change, et le montant final vous est affiché avant confirmation.',
                    'Votre banque peut appliquer ses propres frais de change ou de transaction internationale, indépendants de Cardnd.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.5 Remboursements et annulations',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Les remboursements sont exécutés par Stripe vers le moyen de paiement d’origine : nous ne pouvons pas rembourser sur une autre carte ni sur un autre compte.',
                    'Si la réservation n’a pas encore été confirmée par une agence, il n’y a aucun remboursement à effectuer : la pré-autorisation est simplement libérée et aucun montant n’a été prélevé.',
                    'Après confirmation, le montant remboursé dépend du délai entre votre annulation et l’heure de prise en charge, selon la politique d’annulation affichée avant le paiement et rappelée dans votre réservation.',
                    'Le délai de restitution des fonds sur votre compte dépend de votre banque, généralement 5 à 10 jours ouvrés.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.6 Prévention de la fraude',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Stripe analyse les transactions afin de détecter et prévenir la fraude (notamment via Stripe Radar). À cette fin, Stripe peut collecter et traiter des données techniques : adresse IP, caractéristiques de l’appareil et du navigateur, et signaux comportementaux liés à la transaction.',
                    'Cardnd peut refuser, suspendre ou annuler une transaction suspecte et conserver les éléments nécessaires au traitement d’un dossier de fraude ou d’un litige bancaire.',
                    'Bases légales : intérêt légitime (sécurité de la plateforme) et obligations légales (prévention de la fraude et du blanchiment).',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.7 Partage et transferts liés au paiement',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Transmis à Stripe : le montant, la devise, la référence de la réservation, votre nom, votre adresse e-mail et les données techniques nécessaires aux contrôles anti-fraude.',
                    'Transmis à l’agence de location : la confirmation que la réservation est payée en ligne et, le cas échéant, le solde à régler sur place — JAMAIS vos données bancaires.',
                    'Le traitement des paiements implique un transfert de données en dehors du Maroc, notamment vers l’Union européenne, les États-Unis et le Canada, encadré par les garanties contractuelles et techniques appropriées (voir la section 8).',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.8 Conservation des données de paiement',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Les enregistrements de transaction (montant, devise, statut, identifiants Stripe, remboursements) sont conservés pendant la durée de conservation comptable et fiscale applicable, puis supprimés ou anonymisés.',
                    'Ces enregistrements ne contiennent aucune donnée de carte exploitable.',
                    'La suppression de votre compte n’entraîne pas la suppression des enregistrements comptables que la loi nous impose de conserver.',
                  ],
                },
              ],
            },
            {
              type: 'sub',
              title: '7.9 Vos droits sur les données de paiement',
              blocks: [
                {
                  type: 'list',
                  items: [
                    'Vous pouvez demander l’accès, la rectification ou la suppression de vos données de paiement détenues par Cardnd en écrivant à privacy@cardnd.com.',
                    'Pour les données que Stripe traite en tant que responsable de traitement indépendant, adressez votre demande à Stripe via https://stripe.com/privacy.',
                    'Pour contester un débit, écrivez d’abord à support@cardnd.com : nous pouvons retrouver la transaction à partir de sa référence Stripe et, si nécessaire, déclencher le remboursement.',
                  ],
                },
              ],
            },
            { type: 'link', label: 'Politique de confidentialité de Stripe', href: 'https://stripe.com/privacy' },
            {
              type: 'callout',
              alert: true,
              text: 'Cardnd ne vous demandera jamais votre numéro de carte complet, votre cryptogramme CVC ou vos identifiants bancaires par e-mail, par téléphone, par WhatsApp ou via le chat. Signalez toute demande de ce type à support@cardnd.com.',
            },
          ],
        },
        {
          id: 'section-8',
          num: '8',
          title: 'Transferts internationaux',
          blocks: [
            {
              type: 'p',
              text: 'Vos données peuvent être traitées en dehors du Maroc par des prestataires de confiance, notamment notre prestataire de paiement Stripe (Union européenne, États-Unis, Canada). Nous utilisons des garanties appropriées (ex. clauses contractuelles types, mesures de sécurité techniques et organisationnelles) pour les protéger.',
            },
          ],
        },
        {
          id: 'section-9',
          num: '9',
          title: 'Cookies & technologies similaires',
          blocks: [
            {
              type: 'list',
              items: [
                'Cookies essentiels : nécessaires pour la connexion, la sécurité et les fonctions de base.',
                'Cookies analytics : pour mesurer l’usage et améliorer le produit.',
                'Pixels/SDKs marketing : uniquement avec votre consentement lorsque requis.',
                'Vous pouvez gérer vos préférences via le navigateur/l’app ; le blocage des cookies essentiels peut dégrader le service.',
              ],
            },
          ],
        },
        {
          id: 'section-10',
          num: '10',
          title: 'Conservation des données',
          blocks: [
            {
              type: 'list',
              items: [
                'Données de compte : conservées tant que votre compte est actif puis pour une durée limitée après suppression pour la conformité et la gestion des litiges.',
                'Dossiers de réservation : conservés pour répondre aux exigences légales/fiscales et à la lutte contre la fraude.',
                'Messages de support : conservés pour la qualité de service et le suivi.',
                'Nous supprimons ou anonymisons régulièrement les données devenues inutiles.',
              ],
            },
          ],
        },
        {
          id: 'section-11',
          num: '11',
          title: 'Vos droits (Loi 09-08)',
          blocks: [
            {
              type: 'list',
              items: [
                'Accéder à vos données et en obtenir une copie.',
                'Rectifier des données inexactes ou incomplètes.',
                'Demander la suppression lorsque applicable (ex. données non nécessaires).',
                'Vous opposer à certains traitements ou retirer votre consentement lorsque nous nous fondons sur celui-ci.',
                'Déposer une réclamation auprès de l’autorité marocaine de protection des données (CNDP).',
              ],
            },
          ],
        },
        {
          id: 'section-12',
          num: '12',
          title: 'Sécurité',
          blocks: [
            {
              type: 'list',
              items: [
                'Chiffrement en transit, infrastructure renforcée et contrôles d’accès.',
                'Surveillance régulière, sauvegardes et journaux d’audit pour détecter et répondre aux incidents.',
                'Aucune méthode n’est sûre à 100 % ; nous améliorons en continu nos protections.',
              ],
            },
          ],
        },
        {
          id: 'section-13',
          num: '13',
          title: 'Protection des mineurs',
          blocks: [
            {
              type: 'p',
              text: 'Cardnd ne s’adresse pas aux enfants de moins de 16 ans. Si nous apprenons que des données ont été collectées sans consentement approprié, nous les supprimerons.',
            },
          ],
        },
        {
          id: 'section-14',
          num: '14',
          title: 'Modifications de la politique',
          blocks: [
            {
              type: 'p',
              text: 'Nous pouvons mettre à jour la présente Politique de Confidentialité. Les changements importants seront notifiés dans l’app ou par e-mail. La poursuite d’utilisation vaut acceptation.',
            },
          ],
        },
        {
          id: 'section-15',
          num: '15',
          title: 'Contact & DPO',
          blocks: [
            {
              type: 'p',
              text: 'Pour toute demande relative à la confidentialité, contactez privacy@cardnd.com. Aucun DPO (Délégué à la Protection des Données) n’est nommé à ce jour.',
            },
          ],
        },
      ],
    },
  ],
  footnote:
    'Cette politique résume la manière dont Cardnd traite les données personnelles pour opérer la place de marché. Certaines fonctionnalités peuvent varier selon l’Agence et le moyen de paiement.',
};
