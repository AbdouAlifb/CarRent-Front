/* FAQ, verbatim from `en.json › aboutUs.faqs` and `en.json › Profile.faqs` (same ids as ../fr/faq.ts). */
import type { FaqContent } from '../types';

export const FAQ: FaqContent = {
  lead: 'Find answers to common questions about booking and renting cars in Morocco.',
  groups: [
    {
      id: 'reservation',
      title: 'Booking and renting in Morocco',
      items: [
        {
          id: 'comment-reserver-une-voiture-au-maroc',
          q: 'How to book a car in Morocco?',
          a: 'Booking a car in Morocco is easy. Choose your car type, duration, compare prices, book with your preferred supplier, provide the required documents, sign the rental agreement, notify the pick-up date and you’re done. Understand the car rental process, bring a valid license, travel insurance, a valid credit card to pay at gas stations, and drive to different locations at fixed speed limits.',
        },
        {
          id: 'puis-je-modifier-prolonger-ou-annuler',
          q: 'Can I change, extend or cancel my booking?',
          a: 'You can cancel from “My trips”, according to the refund policy shown before you book. To extend, send a request from “My trips”; to change, contact support.',
        },
        {
          id: 'est-il-sur-de-reserver-une',
          q: 'Is it safe to book a car in Morocco?',
          a: 'Yes, it’s safe to book a car in Morocco. But as with any travel destination, be cautious and secure your belongings, be aware of your surroundings. Follow local traffic rules and regulations.',
        },
        {
          id: 'combien-ca-coute',
          q: 'How much?',
          a: 'The price to rent a car in Morocco depends on the car type, duration, and location. On Cardnd you can compare models, and the total price, service fee included, is shown before you book.',
        },
        {
          id: 'quel-age-dois-je-avoir-pour',
          q: 'How old do I have to be to book a car in Morocco?',
          a: 'In Morocco, you must be at least 21 years old to book a car. Some suppliers require 23. Check the car rental requirements for each company before booking. Understand the rental process, traffic rules, and get ready to drive through the Atlas mountains, sand dunes in a luxury car. An international driving license may not be required.',
        },
        {
          id: 'quel-type-de-vehicule-choisir-pour',
          q: 'What kind of vehicle to choose for Morocco?',
          a: 'Think about your travel needs and choose the right size vehicle to fit your group when traveling in Morocco. If your trip is a family holiday and space for luggage is a problem, consider renting a 7-seater or a van.',
        },
        {
          id: 'ou-puis-je-acheter-une-assurance',
          q: 'Where can I buy additional insurance to reduce the excess?',
          a: 'Cardnd does not sell insurance. The cover and the excess are the agency’s: ask it whether it offers an option to reduce the excess. Such an option does not remove the deposit, which is taken by card imprint or in cash depending on the agency.',
        },
        {
          id: 'qu-est-ce-que-la-renonciation',
          q: 'What is collision damage waiver?',
          a: 'If the loss or damage to the vehicle is not the driver or renter’s fault, the collision damage waiver/loss damage waiver with excess limits the customer’s liability.',
        },
        {
          id: 'comment-puis-je-payer-ma-reservation',
          q: 'How do I pay for my booking?',
          a: 'According to the payment terms shown when you book: they say what is paid online by card and what is paid at the agency. When you collect the car, the agency takes a deposit by card imprint or in cash, depending on the agency.',
        },
      ],
    },
    {
      id: 'conditions',
      title: 'Rental conditions',
      items: [
        {
          id: 'quels-documents-sont-requis',
          q: 'What documents are required?',
          a: "ID card or passport, a valid driver's license held for at least 2 years, and credit card in the driver's name (or cash deposit if the agency allows it).",
        },
        {
          id: 'le-depot-de-garantie',
          q: 'Is the security deposit charged?',
          a: 'No. It is taken by card imprint or in cash, depending on the agency, and returned after the rental if no damage or fine is found.',
        },
        {
          id: 'kilometrage-et-carburant',
          q: 'Mileage and fuel',
          a: 'The mileage included is shown on each car; unless otherwise stated, return with the same fuel level.',
        },
        {
          id: 'assurance-et-franchise',
          q: 'Insurance and deductible',
          a: 'Basic coverage provided by the agency. A deductible may apply. Options to reduce the deductible may be offered.',
        },
        {
          id: 'annulation',
          q: 'Cancellation',
          a: "According to the refund policy shown before you book.",
        },
        {
          id: 'conducteur-additionnel',
          q: 'Additional driver',
          a: 'Often possible with a valid license; may incur fees.',
        },
        {
          id: 'livraison-et-reprise',
          q: 'Delivery and pickup',
          a: 'Available when the agency delivers, within the rental city (airport, hotel, home). The car is returned where it was picked up. The delivery fee is shown before you book.',
        },
        {
          id: 'modes-de-paiement',
          q: 'Payment methods',
          a: 'According to the payment terms shown when you book. The service fee is included in the total price shown.',
        },
        {
          id: 'age-minimum',
          q: 'Minimum age',
          a: 'Generally 21 years old (varies by model/agency).',
        },
      ],
    },
  ],
};
