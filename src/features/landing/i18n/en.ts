import { translation } from '@/i18n';
import type { fr } from './fr';
import { agadir } from './copy/en/agadir';
import { casablanca } from './copy/en/casablanca';
import { dakhla } from './copy/en/dakhla';
import { essaouira } from './copy/en/essaouira';
import { fes } from './copy/en/fes';
import { hub } from './copy/en/hub';
import { kenitra } from './copy/en/kenitra';
import { marrakech } from './copy/en/marrakech';
import { meknes } from './copy/en/meknes';
import { nador } from './copy/en/nador';
import { oujda } from './copy/en/oujda';
import { rabat } from './copy/en/rabat';
import { tanger } from './copy/en/tanger';
import { tetouan } from './copy/en/tetouan';

export const en = translation<typeof fr>()({
  'car.eyebrow': 'Car rental',
  'car.title': 'Car rental in <serif>{city}</serif>',
  'car.lead': 'Cars from verified agencies in {city}. The total price and the payment terms are shown before you book.',
  'car.cta': 'See available cars',
  'car.from': 'from {price} / day',
  'car.rail.title': 'Available in {city}',
  'car.rail.empty': 'No car is online in {city} right now. Search with your dates to see nearby agencies.',
  'car.rail.error': 'Couldn’t load the cars.',
  'car.about.title': 'Renting a car in {city}',
  'car.airport.title': 'At {airport} airport',
  'car.around.title': 'Where to go from {city}',
  'faq.title': 'Frequently asked questions',
  'car.faq.price.q': 'How much does car rental cost in {city}?',
  'car.faq.price.a':
    'The price depends on the model, the season and the length of the rental. On Cardnd the total price, service fee included, is shown before you book.',
  'car.faq.airport.q': 'Can I pick up the car at {airport} airport?',
  'car.faq.airport.a':
    'Yes, when the agency delivers: choose delivery when you book and give {airport} airport ({code}) as the address. The delivery fee is shown before you pay, and some agencies deliver for free.',
  'car.faq.card.q': 'How does payment work?',
  'car.faq.card.a':
    'According to the payment terms shown when you book: they say what is pre-authorised online and what you pay at the agency. The deposit is taken by card imprint or in cash, depending on the agency.',
  'car.faq.docs.q': 'Which documents do I need to rent a car in {city}?',
  'car.faq.docs.a':
    'An ID card or passport, a valid driving licence and a bank card in the driver’s name. The licence must be at least 2 years old. The minimum age is usually 21, depending on the model and the agency; the deposit is set by the agency and shown on each car.',
  'car.faq.cancel.q': 'Can I cancel my booking?',
  'car.faq.cancel.a':
    'Yes. The cancellation and refund terms for your dates are shown before you pay, and you cancel from “My trips”.',
  'car.others.title': 'Car rental in other cities',
  'car.others.link': 'Car rental in {city}',
  // "Travelling from France or Europe?" (Decision 128): live facts only, see `travellers.ts`.
  'travel.title': 'Travelling from France or Europe?',
  'travel.lead': 'What to know before booking a car in {city} from abroad.',
  'travel.price.title': 'Price',
  'travel.price.text':
    'From {mad} a day, that is {eur}. You can pay in euros: choose EUR under “Language and currency” and your card is charged in euros, the amount shown before payment.',
  'travel.price.textMad': 'From {mad} a day. The total price is shown before you book.',
  'travel.length.title': 'Rental length',
  'travel.length.text': 'Rentals from {days} days. Enter your dates to see the available cars and the total price.',
  'travel.pay.title': 'Payment',
  'travel.pay.commission_only':
    'Online, by card: Cardnd’s share (service fee), first pre-authorised, then charged when the agency accepts your request. At the agency: the rest of the rental, then the deposit. Both amounts are shown before you pay.',
  'travel.pay.full':
    'Online, by card: the rental price, first pre-authorised, then charged when the agency accepts your request. At the agency: the deposit.',
  'travel.deposit.title': 'Deposit',
  'travel.deposit.text':
    'Set by the agency and shown on every car: usually {mad} in {city}, that is {eur}. Taken as a card hold or in cash depending on the agency, and returned when the car comes back undamaged.',
  'travel.deposit.textMad':
    'Set by the agency and shown on every car: usually {mad} in {city}. Taken as a card hold or in cash depending on the agency, and returned when the car comes back undamaged.',
  'travel.deposit.textNone':
    'Set by the agency and shown on every car before you book. Taken as a card hold or in cash depending on the agency, and returned when the car comes back undamaged.',
  'travel.docs.title': 'Documents',
  'travel.docs.text':
    'A driving licence held for at least 2 years, your passport or ID card, and a bank card in the driver’s name. The minimum age is usually 21, depending on the model and the agency.',
  'travel.airport.title': 'Arriving at the airport',
  'travel.airport.text':
    'Cardnd has no desk at {airport}: when the agency delivers, it hands you the car there. Choose delivery when you book; the fee is shown before payment, and some agencies deliver for free.',
  'car.experiences.title': 'Things to do in {city}',
  'car.experiences.link': 'See experiences in {city}',
  'seo.car.title': 'Car rental in {city}: verified agencies, total price shown',
  'seo.car.description':
    'Rent a car in {city} from verified agencies: total price shown before you book, delivery available when the agency delivers.',
  'crumb.home': 'Home',
  'exp.eyebrow': 'Experiences',
  'exp.title': 'Things to do and experiences in <serif>{city}</serif>',
  'exp.lead':
    'Day trips, desert outings and workshops run by verified providers. The price is shown before you book, and your card is only charged once the provider confirms.',
  'exp.list.title': 'Experiences to book in {city}',
  'exp.list.empty': 'No experience is online in {city} right now.',
  'exp.list.error': 'Couldn’t load the experiences.',
  'exp.all': 'All experiences',
  'exp.about.title': 'What to do in {city}',
  'exp.around.title': 'Around {city}',
  'exp.faq.card.q': 'When is my card charged?',
  'exp.faq.card.a':
    'Your card is pre-authorised when you book, then charged only when the provider confirms. If they don’t confirm, nothing is charged.',
  'exp.faq.pickup.q': 'Is hotel pickup included?',
  'exp.faq.pickup.a':
    'It depends on the experience: its page says whether pickup from your hotel or riad is offered, and on what terms.',
  'exp.faq.voucher.q': 'What happens on the day?',
  'exp.faq.voucher.a':
    'Once confirmed, you receive a booking voucher with a QR code and a PIN code to show the provider.',
  'exp.faq.cancel.q': 'Can I cancel?',
  'exp.faq.cancel.a': 'The cancellation terms of each experience are shown on its page before you book.',
  'exp.car.title': 'Explore at your own pace',
  'exp.car.link': 'Rent a car in {city}',
  'seo.exp.title': 'Things to do in {city}: day trips and experiences to book',
  'seo.exp.description':
    'Book activities and day trips in {city} with verified providers: price shown before you book, card charged only on confirmation.',
  'stats.cars': { one: '{count} car', other: '{count} cars' },
  'stats.agencies': { one: '{count} verified agency', other: '{count} verified agencies' },
  'car.driving.title': 'Driving and parking in {city}',
  'car.itineraries.title': 'Road-trip ideas from {city}',
  'car.tips.title': 'Good to know in {city}',
  'car.more.title': 'Airport and car types',
  'car.hub.link': 'Car rental in Morocco: every city',
  'hub.eyebrow': 'Car rental',
  'hub.title': 'Car rental <serif>in Morocco</serif>',
  'hub.lead':
    'Cars from verified local agencies in Morocco’s main cities and airports. The total price and the payment terms are shown before you book.',
  'hub.name': 'Car rental in Morocco',
  'hub.cta': 'See available cars',
  'hub.rail.title': 'Cheapest right now',
  'hub.cities.title': 'Rent a car by city',
  'hub.airports.title': 'Rent a car at the airport',
  'hub.categories.title': 'By type of car',
  'hub.rail.empty': 'No car is online right now. Search with your dates.',
  'hub.how.1.title': '1. Choose your car',
  'hub.how.1.text':
    'Enter the city and your dates: the total price is shown before you book, service fee included, with the deposit set by the agency.',
  'hub.how.2.title': '2. A verified agency confirms',
  'hub.how.2.text':
    'Your request goes to verified agencies, and the first one to accept takes the booking. You pay according to the payment terms shown when you book.',
  'hub.how.3.title': '3. Collect the car',
  'hub.how.3.text':
    'Show your voucher (QR code and PIN code) at the agency, or have the car delivered within the rental city, to the airport, your hotel or riad, when the agency delivers.',
  'airport.eyebrow': 'Airport car rental',
  'airport.title': 'Car rental at <serif>{airport}</serif> airport',
  'airport.lead':
    'Cars from verified agencies in {city}, delivered to {airport} airport ({code}) when the agency delivers. The total price and the delivery fee are shown before you book.',
  'airport.name': '{airport} airport',
  'airport.link': 'Car rental at {airport} airport',
  'airport.rail.title': 'Cars online in {city}',
  'airport.rail.hint': 'Airport delivery depends on each agency: you see it when you book.',
  'airport.intro.title': 'Renting a car at {airport} airport',
  'airport.arrival.title': 'Your car when you land',
  'airport.night.title': 'Late-night or early-morning flight',
  'airport.road.title': 'Leaving the airport',
  'airport.prepare.title': 'What to have ready before you land',
  'airport.prepare.text':
    'Keep your passport or ID card, your driving licence and the bank card in the driver’s name to hand: the agency needs them to hand over the car; the deposit is taken by card imprint or in cash, depending on the agency. Your booking voucher, with its QR code and PIN code, is in “My trips”. When you book, pick a realistic pickup time after landing.',
  'airport.faq.fee.q': 'Is delivery to {airport} airport charged?',
  'airport.faq.fee.a':
    'It depends on the agency. Choose delivery and give the airport when you book: the delivery fee is shown before you pay, and some agencies deliver for free.',
  'airport.others.title': 'Car rental at other airports',
  'airport.city.title': 'Around {city}',
  'category.automatique.name': 'Automatic car',
  'category.suv4x4.name': 'SUV and 4×4',
  'category.economique.name': 'Economy car',
  'category.luxe.name': 'Luxury car',
  'category.automatique.link': 'Automatic car in {city}',
  'category.suv4x4.link': 'SUV and 4×4 in {city}',
  'category.economique.link': 'Economy car in {city}',
  'category.luxe.link': 'Luxury car in {city}',
  'category.automatique.title': 'Automatic car rental in <serif>{city}</serif>',
  'category.suv4x4.title': 'SUV and 4×4 rental in <serif>{city}</serif>',
  'category.economique.title': 'Economy car rental in <serif>{city}</serif>',
  'category.luxe.title': 'Luxury car rental in <serif>{city}</serif>',
  'category.automatique.about': 'An automatic in {city}',
  'category.suv4x4.about': 'An SUV or 4×4 in {city}',
  'category.economique.about': 'An economy car in {city}',
  'category.luxe.about': 'A luxury car in {city}',
  'category.list.title': 'Online in {city}',
  'category.list.empty': 'No car of this type is online in {city} right now. Search with your dates to see every car.',
  'category.cta': 'See for my dates',
  'category.others.title': 'Other car types in {city}',
  'category.automatique.faq1.q': 'Do I need a special licence for an automatic?',
  'category.automatique.faq1.a':
    'No: a valid car driving licence is enough, whether the gearbox is manual or automatic. The documents are the same: ID card or passport, licence and a bank card in the driver’s name.',
  'category.automatique.faq2.q': 'How do I see the automatics free on my dates?',
  'category.automatique.faq2.a':
    'The list above shows the automatics online. “See for my dates” opens the results filtered on automatic gearboxes, with the cars free on your search dates.',
  'category.suv4x4.faq1.q': 'Is every SUV a 4×4?',
  'category.suv4x4.faq1.a':
    'No. Many SUVs are two-wheel drive, which is fine on tarmac mountain roads. If you plan to drive on tracks, ask the agency whether the car is a true 4×4 and whether tracks are allowed.',
  'category.suv4x4.faq2.q': 'What deposit is there for an SUV?',
  'category.suv4x4.faq2.a':
    'The deposit is set by the agency and shown on each car before you book. It is taken by card imprint or in cash, depending on the agency, then returned after the rental if the car comes back undamaged.',
  'category.economique.faq1.q': 'Is a small car fine on the motorway?',
  'category.economique.faq1.a':
    'Yes, a city car or a compact handles the motorway without trouble. For long drives with several people and luggage, check the number of seats and the category on the car’s page.',
  'category.economique.faq2.q': 'Are mileage and fuel included?',
  'category.economique.faq2.a':
    'The mileage included is shown on each car; unless stated otherwise, the car goes back with the same fuel level as at pickup. Each agency’s terms are shown before you book.',
  'category.luxe.faq1.q': 'What deposit is there for a luxury car?',
  'category.luxe.faq1.a':
    'It is set by the agency and shown on each car before you book; it is often higher than for a city car. It is taken by card imprint or in cash, depending on the agency, then returned after the rental.',
  'category.luxe.faq2.q': 'Can a luxury car be delivered to my hotel?',
  'category.luxe.faq2.a':
    'Yes, when the agency delivers: choose delivery when you book and give the address of the hotel or riad, within the rental city. The delivery fee is shown before you pay.',
  'crumb.hub': 'Car rental in Morocco',
  'seo.hub.title': 'Car rental Morocco: cities, airports, verified agencies',
  'seo.hub.description':
    'Rent a car in Morocco from verified agencies: Marrakech, Casablanca, Rabat, Tangier, Fez, Agadir and their airports. Total price shown before you book.',
  'seo.airport.title': 'Car rental at {airport} airport ({code}): verified agencies',
  'seo.airport.description':
    'Rent a car at {airport} airport from verified agencies in {city}: delivery available when the agency delivers, total price shown before you book.',
  'seo.category.automatique.title': 'Automatic car rental in {city}: verified agencies',
  'seo.category.suv4x4.title': 'SUV and 4×4 rental in {city}: verified agencies',
  'seo.category.economique.title': 'Cheap car rental in {city}: city cars and compacts',
  'seo.category.luxe.title': 'Luxury car rental in {city}: premium saloons and SUVs',
  'seo.category.automatique.description':
    'Rent an automatic car in {city} from verified agencies: total price shown before you book, delivery available depending on the agency.',
  'seo.category.suv4x4.description':
    'Rent an SUV or 4×4 in {city} from verified agencies: deposit shown on each car, total price before you book.',
  'seo.category.economique.description':
    'Rent an economy car in {city}: city cars and compacts from verified agencies, cheapest first, total price shown before you book.',
  'seo.category.luxe.description':
    'Rent a luxury car in {city} from verified agencies: premium saloons and SUVs, deposit and total price shown, delivery available depending on the agency.',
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
});
