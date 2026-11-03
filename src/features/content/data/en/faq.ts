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
          a: 'Yes, you can change, extend, or cancel your booking, according to the car rental company’s terms and conditions you booked with. Please read the terms carefully before booking.',
        },
        {
          id: 'est-il-sur-de-reserver-une',
          q: 'Is it safe to book a car in Morocco?',
          a: 'Yes, it’s safe to book a car in Morocco. But as with any travel destination, be cautious and secure your belongings, be aware of your surroundings. Follow local traffic rules and regulations.',
        },
        {
          id: 'combien-ca-coute',
          q: 'How much?',
          a: 'The price to rent a car in Morocco depends on the car type, duration, and location. But you can compare prices on our website and find the best offer.',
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
          a: 'During the booking process, you can buy additional insurance from us. You will have no personal risk. Please note that this insurance does not remove or reduce the security deposit that will be held on your credit card during the rental period.',
        },
        {
          id: 'qu-est-ce-que-la-renonciation',
          q: 'What is collision damage waiver?',
          a: 'If the loss or damage to the vehicle is not the driver or renter’s fault, the collision damage waiver/loss damage waiver with excess limits the customer’s liability.',
        },
        {
          id: 'comment-puis-je-payer-ma-reservation',
          q: 'How do I pay for my booking?',
          a: 'For online payments, we accept Visa, Mastercard, American Express. Please note that the local supplier will ask you to leave a security deposit for the car when you pick it up. This will show as a small amount (Excess + VAT) on the primary driver’s credit card as a block.',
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
          a: "ID card or passport, valid driver's license, and credit card in the driver's name (or cash deposit if the agency allows it).",
        },
        {
          id: 'le-depot-de-garantie',
          q: 'Is the security deposit charged?',
          a: 'Generally, it is pre-authorized (blocked) and released after return if no damage/violation is found.',
        },
        {
          id: 'kilometrage-et-carburant',
          q: 'Mileage and fuel',
          a: 'Unless otherwise stated: unlimited mileage and return with the same fuel level.',
        },
        {
          id: 'assurance-et-franchise',
          q: 'Insurance and deductible',
          a: 'Basic coverage provided by the agency. A deductible may apply. Options to reduce the deductible may be offered.',
        },
        {
          id: 'annulation',
          q: 'Cancellation',
          a: "According to the agency's policy (often free up to 24–48h). Exact conditions are displayed before payment.",
        },
        {
          id: 'conducteur-additionnel',
          q: 'Additional driver',
          a: 'Often possible with a valid license; may incur fees.',
        },
        {
          id: 'livraison-et-reprise',
          q: 'Delivery and pickup',
          a: 'Often available (airport, hotel, home). Indicate the address during booking to see availability and fees.',
        },
        {
          id: 'modes-de-paiement',
          q: 'Payment methods',
          a: 'Cash, credit card, or online (depending on the agency). Service fees clearly displayed.',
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
