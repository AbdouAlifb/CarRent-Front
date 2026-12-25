/**
 * Landing pages (Decisions 110, 114): page labels and head tags. The long texts of the hub and of each city (car,
 * airport and category pages) are in `copy/fr/<city>.ts` (drafted from public facts, owner to review).
 */
import { agadir } from './copy/fr/agadir';
import { casablanca } from './copy/fr/casablanca';
import { dakhla } from './copy/fr/dakhla';
import { essaouira } from './copy/fr/essaouira';
import { fes } from './copy/fr/fes';
import { hub } from './copy/fr/hub';
import { kenitra } from './copy/fr/kenitra';
import { marrakech } from './copy/fr/marrakech';
import { meknes } from './copy/fr/meknes';
import { nador } from './copy/fr/nador';
import { oujda } from './copy/fr/oujda';
import { rabat } from './copy/fr/rabat';
import { tanger } from './copy/fr/tanger';
import { tetouan } from './copy/fr/tetouan';

export const fr = {
  'car.eyebrow': 'Location de voiture',
  'car.title': 'Location de voiture à <serif>{city}</serif>',
  'car.lead':
    'Des voitures d’agences vérifiées à {city}. Le prix total et les conditions de paiement s’affichent avant de réserver.',
  'car.cta': 'Voir les voitures disponibles',
  'car.from': 'dès {price} / jour',
  'car.rail.title': 'Disponibles à {city}',
  'car.rail.empty':
    'Aucune voiture n’est en ligne à {city} pour le moment. Lancez une recherche avec vos dates pour voir les agences proches.',
  'car.rail.error': 'Impossible de charger les voitures.',
  'car.about.title': 'Louer une voiture à {city}',
  'car.airport.title': 'À l’aéroport {airport}',
  'car.around.title': 'Où aller depuis {city}',
  'faq.title': 'Questions fréquentes',
  'car.faq.price.q': 'Combien coûte une location de voiture à {city} ?',
  'car.faq.price.a':
    'Le prix dépend du modèle, de la saison et de la durée. Sur Cardnd, le prix total s’affiche avant de réserver, frais de service compris.',
  'car.faq.airport.q': 'Peut-on récupérer la voiture à l’aéroport {airport} ?',
  'car.faq.airport.a':
    'Oui, quand l’agence livre : choisissez la livraison au moment de réserver et indiquez l’aéroport {airport} ({code}). Les frais de livraison s’affichent avant le paiement, et certaines agences livrent gratuitement.',
  'car.faq.card.q': 'Comment se passe le paiement ?',
  'car.faq.card.a':
    'Selon le mode de paiement affiché au moment de réserver : il indique ce qui est pré-autorisé en ligne et ce qui se règle à l’agence. La caution est prise par empreinte bancaire ou en espèces, selon l’agence.',
  'car.faq.docs.q': 'Quels documents faut-il pour louer une voiture à {city} ?',
  'car.faq.docs.a':
    'Une pièce d’identité ou un passeport, un permis de conduire valide et une carte bancaire au nom du conducteur. Le permis doit avoir au moins 2 ans. L’âge minimum est en général de 21 ans, selon le modèle et l’agence ; la caution est fixée par l’agence et affichée sur chaque voiture.',
  'car.faq.cancel.q': 'Puis-je annuler ma réservation ?',
  'car.faq.cancel.a':
    'Oui. Les conditions d’annulation et de remboursement de vos dates s’affichent avant le paiement, et vous annulez depuis « Mes voyages ».',
  'car.others.title': 'Location de voiture dans d’autres villes',
  'car.others.link': 'Location de voiture à {city}',
  // « Vous venez de France ou d’Europe ? » (Decision 128): live facts only, see `travellers.ts`.
  'travel.title': 'Vous venez de France ou d’Europe ?',
  'travel.lead': 'L’essentiel avant de réserver une voiture à {city} depuis l’étranger.',
  'travel.price.title': 'Prix',
  'travel.price.text':
    'Dès {mad} par jour, soit {eur}. Vous pouvez payer en euros : choisissez EUR dans « Langue et devise », la carte est alors débitée en euros, au montant affiché avant le paiement.',
  'travel.price.textMad': 'Dès {mad} par jour. Le prix total s’affiche avant de réserver.',
  'travel.length.title': 'Durée',
  'travel.length.text':
    'Location à partir de {days} jours. Indiquez vos dates pour voir les voitures libres et le prix total.',
  'travel.pay.title': 'Paiement',
  'travel.pay.commission_only':
    'En ligne, par carte : la part Cardnd (frais de service), d’abord pré-autorisée puis débitée quand l’agence accepte votre demande. À l’agence : le reste de la location, puis la caution. Les deux montants s’affichent avant de payer.',
  'travel.pay.full':
    'En ligne, par carte : le prix de la location, d’abord pré-autorisé puis débité quand l’agence accepte votre demande. À l’agence : la caution.',
  'travel.deposit.title': 'Caution',
  'travel.deposit.text':
    'Fixée par l’agence et affichée sur chaque voiture : {mad} en général à {city}, soit {eur}. Prise par empreinte bancaire ou en espèces selon l’agence, et restituée au retour si la voiture revient sans dommage.',
  'travel.deposit.textMad':
    'Fixée par l’agence et affichée sur chaque voiture : {mad} en général à {city}. Prise par empreinte bancaire ou en espèces selon l’agence, et restituée au retour si la voiture revient sans dommage.',
  'travel.deposit.textNone':
    'Fixée par l’agence et affichée sur chaque voiture avant de réserver. Prise par empreinte bancaire ou en espèces selon l’agence, et restituée au retour si la voiture revient sans dommage.',
  'travel.docs.title': 'Documents',
  'travel.docs.text':
    'Un permis de conduire valide depuis au moins 2 ans, votre passeport ou votre carte d’identité et une carte bancaire au nom du conducteur. L’âge minimum est en général de 21 ans, selon le modèle et l’agence.',
  'travel.airport.title': 'Arrivée à l’aéroport',
  'travel.airport.text':
    'Cardnd n’a pas de comptoir à l’aéroport {airport} : quand l’agence livre, elle vous y remet la voiture. Choisissez la livraison en réservant ; les frais s’affichent avant le paiement, et certaines agences livrent gratuitement.',
  'car.experiences.title': 'À faire à {city}',
  'car.experiences.link': 'Voir les expériences à {city}',
  'seo.car.title': 'Location de voiture à {city} : agences vérifiées, prix total affiché',
  'seo.car.description':
    'Louez une voiture à {city} auprès d’agences vérifiées : prix total affiché avant de réserver, livraison possible quand l’agence livre.',
  'crumb.home': 'Accueil',
  'exp.eyebrow': 'Expériences',
  'exp.title': 'Activités et expériences à <serif>{city}</serif>',
  'exp.lead':
    'Excursions, sorties dans le désert et ateliers proposés par des prestataires vérifiés. Le prix s’affiche avant de réserver et votre carte n’est débitée qu’une fois le prestataire confirmé.',
  'exp.list.title': 'Expériences à réserver à {city}',
  'exp.list.empty': 'Aucune expérience n’est en ligne à {city} pour le moment.',
  'exp.list.error': 'Impossible de charger les expériences.',
  'exp.all': 'Toutes les expériences',
  'exp.about.title': 'Que faire à {city} ?',
  'exp.around.title': 'Autour de {city}',
  'exp.faq.card.q': 'Quand ma carte est-elle débitée ?',
  'exp.faq.card.a':
    'Votre carte est pré-autorisée à la réservation, puis débitée seulement quand le prestataire confirme. S’il ne confirme pas, rien n’est débité.',
  'exp.faq.pickup.q': 'La prise en charge à l’hôtel est-elle comprise ?',
  'exp.faq.pickup.a':
    'Cela dépend de l’expérience : sa fiche indique si la prise en charge à l’hôtel ou au riad est proposée, et à quelles conditions.',
  'exp.faq.voucher.q': 'Comment se passe le jour J ?',
  'exp.faq.voucher.a':
    'Après confirmation, vous recevez un bon de réservation avec un QR code et un code PIN, à présenter au prestataire.',
  'exp.faq.cancel.q': 'Puis-je annuler ?',
  'exp.faq.cancel.a': 'Les conditions d’annulation de chaque expérience s’affichent sur sa fiche avant de réserver.',
  'exp.car.title': 'Explorer à votre rythme',
  'exp.car.link': 'Louer une voiture à {city}',
  'seo.exp.title': 'Activités à {city} : excursions et expériences à réserver',
  'seo.exp.description':
    'Réservez des activités et des excursions à {city} auprès de prestataires vérifiés : prix affiché avant de réserver, carte débitée seulement à la confirmation.',
  /* ── Live numbers (hub, city, airport and category pages, Decision 114) ── */
  'stats.cars': { one: '{count} voiture', other: '{count} voitures' },
  'stats.agencies': { one: '{count} agence vérifiée', other: '{count} agences vérifiées' },
  /* ── City page: more texts and links ── */
  'car.driving.title': 'Circuler et se garer à {city}',
  'car.itineraries.title': 'Idées d’itinéraires au départ de {city}',
  'car.tips.title': 'Bon à savoir à {city}',
  'car.more.title': 'Aéroport et types de voiture',
  'car.hub.link': 'Location de voiture au Maroc : toutes les villes',
  /* ── National hub ── */
  'hub.eyebrow': 'Location de voiture',
  'hub.title': 'Location de voiture <serif>au Maroc</serif>',
  'hub.lead':
    'Des voitures d’agences locales vérifiées dans les grandes villes et les aéroports du Maroc. Le prix total et les conditions de paiement s’affichent avant de réserver.',
  'hub.name': 'Location de voiture au Maroc',
  'hub.cta': 'Voir les voitures disponibles',
  'hub.rail.title': 'Les moins chères en ce moment',
  'hub.cities.title': 'Louer une voiture par ville',
  'hub.airports.title': 'Louer une voiture à l’aéroport',
  'hub.categories.title': 'Par type de voiture',
  'hub.rail.empty': 'Aucune voiture n’est en ligne pour le moment. Lancez une recherche avec vos dates.',
  'hub.how.1.title': '1. Choisissez votre voiture',
  'hub.how.1.text':
    'Indiquez la ville et vos dates : le prix total s’affiche avant de réserver, frais de service compris, avec la caution fixée par l’agence.',
  'hub.how.2.title': '2. Une agence vérifiée confirme',
  'hub.how.2.text':
    'Votre demande part vers les agences vérifiées, et la première qui accepte prend la réservation. Vous payez selon le mode de paiement affiché au moment de réserver.',
  'hub.how.3.title': '3. Récupérez la voiture',
  'hub.how.3.text':
    'Présentez votre bon (QR code et code PIN) à l’agence, ou faites-vous livrer dans la ville de location, à l’aéroport, à l’hôtel ou au riad, quand l’agence livre.',
  /* ── Airport pages ── */
  'airport.eyebrow': 'Location de voiture à l’aéroport',
  'airport.title': 'Location de voiture à l’aéroport <serif>{airport}</serif>',
  'airport.lead':
    'Des voitures d’agences vérifiées de {city}, livrées à l’aéroport {airport} ({code}) quand l’agence livre. Le prix total et les frais de livraison s’affichent avant de réserver.',
  'airport.name': 'Aéroport {airport}',
  'airport.link': 'Location de voiture à l’aéroport {airport}',
  'airport.rail.title': 'Voitures en ligne à {city}',
  'airport.rail.hint': 'La livraison à l’aéroport dépend de chaque agence : elle s’affiche au moment de réserver.',
  'airport.intro.title': 'Louer une voiture à l’aéroport {airport}',
  'airport.arrival.title': 'Votre voiture à l’arrivée',
  'airport.night.title': 'Vol tard le soir ou tôt le matin',
  'airport.road.title': 'En quittant l’aéroport',
  'airport.prepare.title': 'À préparer avant d’atterrir',
  'airport.prepare.text':
    'Gardez à portée de main votre passeport ou votre carte d’identité, votre permis de conduire et la carte bancaire au nom du conducteur : l’agence en a besoin pour vous remettre la voiture ; la caution est prise par empreinte bancaire ou en espèces, selon l’agence. Votre bon de réservation, avec son QR code et son code PIN, se trouve dans « Mes voyages ». Au moment de réserver, choisissez une heure de prise en charge réaliste après l’atterrissage.',
  'airport.faq.fee.q': 'La livraison à l’aéroport {airport} est-elle payante ?',
  'airport.faq.fee.a':
    'Cela dépend de l’agence. Choisissez la livraison et indiquez l’aéroport au moment de réserver : les frais de livraison s’affichent avant le paiement, et certaines agences livrent gratuitement.',
  'airport.others.title': 'Location de voiture dans les autres aéroports',
  'airport.city.title': 'Autour de {city}',
  /* ── City × category pages ── */
  'category.automatique.name': 'Voiture automatique',
  'category.suv4x4.name': 'SUV et 4×4',
  'category.economique.name': 'Voiture économique',
  'category.luxe.name': 'Voiture de luxe',
  'category.automatique.link': 'Voiture automatique à {city}',
  'category.suv4x4.link': 'SUV et 4×4 à {city}',
  'category.economique.link': 'Voiture économique à {city}',
  'category.luxe.link': 'Voiture de luxe à {city}',
  'category.automatique.title': 'Location de voiture automatique à <serif>{city}</serif>',
  'category.suv4x4.title': 'Location de SUV et 4×4 à <serif>{city}</serif>',
  'category.economique.title': 'Location de voiture économique à <serif>{city}</serif>',
  'category.luxe.title': 'Location de voiture de luxe à <serif>{city}</serif>',
  'category.automatique.about': 'Une automatique à {city}',
  'category.suv4x4.about': 'Un SUV ou un 4×4 à {city}',
  'category.economique.about': 'Une voiture économique à {city}',
  'category.luxe.about': 'Une voiture de luxe à {city}',
  'category.list.title': 'En ligne à {city}',
  'category.list.empty':
    'Aucune voiture de ce type n’est en ligne à {city} pour le moment. Lancez une recherche avec vos dates pour voir toutes les voitures.',
  'category.cta': 'Voir à mes dates',
  'category.others.title': 'Autres types de voiture à {city}',
  'category.automatique.faq1.q': 'Faut-il un permis particulier pour une voiture automatique ?',
  'category.automatique.faq1.a':
    'Non : un permis de conduire valide pour les voitures suffit, que la boîte soit manuelle ou automatique. Les documents demandés sont les mêmes : pièce d’identité ou passeport, permis et carte bancaire au nom du conducteur.',
  'category.automatique.faq2.q': 'Comment voir les automatiques libres à mes dates ?',
  'category.automatique.faq2.a':
    'La liste ci-dessus montre les automatiques en ligne. « Voir à mes dates » ouvre les résultats filtrés sur la boîte automatique, avec les voitures libres aux dates de votre recherche.',
  'category.suv4x4.faq1.q': 'Un SUV est-il forcément un 4×4 ?',
  'category.suv4x4.faq1.a':
    'Non. Beaucoup de SUV n’ont que deux roues motrices, ce qui suffit pour les routes de montagne goudronnées. Si vous prévoyez des pistes, demandez à l’agence si la voiture est une vraie 4×4 et si les pistes sont autorisées.',
  'category.suv4x4.faq2.q': 'Quelle caution pour un SUV ?',
  'category.suv4x4.faq2.a':
    'La caution est fixée par l’agence et affichée sur chaque voiture avant de réserver. Elle est prise par empreinte bancaire ou en espèces, selon l’agence, puis restituée après le retour si la voiture revient sans dommage.',
  'category.economique.faq1.q': 'Une petite voiture suffit-elle pour l’autoroute ?',
  'category.economique.faq1.a':
    'Oui, une citadine ou une compacte roule sans difficulté sur autoroute. Pour de longs trajets à plusieurs avec des bagages, regardez le nombre de places et la catégorie sur la fiche de la voiture.',
  'category.economique.faq2.q': 'Le kilométrage et le carburant sont-ils compris ?',
  'category.economique.faq2.a':
    'Le kilométrage inclus est indiqué sur chaque voiture ; sauf mention contraire, la voiture se rend avec le même niveau de carburant qu’au départ. Les conditions de chaque agence s’affichent avant de réserver.',
  'category.luxe.faq1.q': 'Quelle caution pour une voiture de luxe ?',
  'category.luxe.faq1.a':
    'Elle est fixée par l’agence et affichée sur chaque voiture avant de réserver ; elle est souvent plus élevée que pour une citadine. Elle est prise par empreinte bancaire ou en espèces, selon l’agence, puis restituée après le retour.',
  'category.luxe.faq2.q': 'Peut-on se faire livrer une voiture de luxe à l’hôtel ?',
  'category.luxe.faq2.a':
    'Oui, quand l’agence livre : choisissez la livraison au moment de réserver et indiquez l’adresse de l’hôtel ou du riad, dans la ville de location. Les frais de livraison s’affichent avant le paiement.',
  /* ── Head tags of the new pages ── */
  'crumb.hub': 'Location de voiture au Maroc',
  'seo.hub.title': 'Location voiture Maroc : villes, aéroports, agences vérifiées',
  'seo.hub.description':
    'Louez une voiture au Maroc auprès d’agences vérifiées : Marrakech, Casablanca, Rabat, Tanger, Fès, Agadir et leurs aéroports. Prix total affiché avant de réserver.',
  'seo.airport.title': 'Location voiture aéroport {airport} ({code}) : agences vérifiées',
  'seo.airport.description':
    'Louez une voiture à l’aéroport {airport} auprès d’agences vérifiées de {city} : livraison possible quand l’agence livre, prix total affiché avant de réserver.',
  'seo.category.automatique.title': 'Location voiture automatique à {city} : agences vérifiées',
  'seo.category.suv4x4.title': 'Location SUV et 4×4 à {city} : agences vérifiées',
  'seo.category.economique.title': 'Location voiture pas chère à {city} : citadines et compactes',
  'seo.category.luxe.title': 'Location voiture de luxe à {city} : berlines et SUV premium',
  'seo.category.automatique.description':
    'Louez une voiture automatique à {city} auprès d’agences vérifiées : prix total affiché avant de réserver, livraison possible selon l’agence.',
  'seo.category.suv4x4.description':
    'Louez un SUV ou un 4×4 à {city} auprès d’agences vérifiées : caution affichée sur chaque voiture, prix total avant de réserver.',
  'seo.category.economique.description':
    'Louez une voiture économique à {city} : citadines et compactes d’agences vérifiées, les moins chères en premier, prix total affiché avant de réserver.',
  'seo.category.luxe.description':
    'Louez une voiture de luxe à {city} auprès d’agences vérifiées : berlines et SUV haut de gamme, caution et prix total affichés, livraison possible selon l’agence.',
  ...hub,
  ...marrakech,
  ...casablanca,
  ...rabat,
  ...tanger,
  ...fes,
  ...agadir,
  ...kenitra,
  ...nador,
  ...meknes,
  ...essaouira,
  ...tetouan,
  ...oujda,
  ...dakhla,
} as const;
