/* About page, verbatim from the legacy catalogue `en.json › aboutUs` (same shape as ../fr/about.ts). */
import type { AboutContent } from '../types';

export const ABOUT: AboutContent = {
  eyebrow: 'ABOUT OUR COMPANY',
  title: 'Your Trusted Marketplace for Car Rentals',
  lead: 'We are transforming the car rental experience by offering a transparent, user-friendly platform that connects renters with trusted vehicle providers. Our mission is to make car rentals as easy and accessible as booking a place to stay.',
  tagline: 'Rent Smarter. Drive Happier.',
  body: 'At our core, we believe in seamless transactions, honest communication, and empowering users with a broad selection of vehicles tailored to their specific needs, wherever they may be.',
  features: [
    'Transparent pricing with no hidden fees',
    'Delivery available depending on the agency',
    'Support by chat and WhatsApp',
    'Customer-reviewed and verified rentals',
  ],
  howItWorks: {
    title: 'How It Works',
    steps: [
      { title: 'Choose Your Car', text: 'Among all the choices we have, choose the car you love.' },
      { title: 'Pick-Up Location', text: 'Book your car and choose where you’d like to pick it up.' },
      { title: 'Enjoy Your Holidays', text: 'Complete your booking and ride safely.' },
    ],
  },
  whyChooseUs: {
    title: 'Why Choose Us',
    reasons: [
      {
        title: 'Effortless & Transparent Booking',
        text: 'Book your car effortlessly with a clear, upfront process, with no hidden fees or surprises.',
      },
      {
        title: 'Convenient Pickup Locations',
        text: 'Choose from a vast network of pickup points, making rentals accessible wherever you are.',
      },
      {
        title: 'Customer Satisfaction & Trust',
        text: 'Enjoy a secure, transparent rental experience with responsive support and trusted reviews.',
      },
    ],
  },
  faq: {
    title: 'Frequently Asked Questions',
    text: 'Find answers to common questions about booking and renting cars in Morocco.',
  },
};
