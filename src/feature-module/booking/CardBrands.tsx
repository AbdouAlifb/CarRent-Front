import React from "react";

/**
 * Accepted-card marks for the checkout reassurance block.
 *
 * Inline SVG on purpose: the storefront ships under a strict asset budget and
 * these must render before Stripe Elements mounts — an <img> row that pops in
 * late reads as a broken payment form. Simplified brand marks (no wordmark
 * lockups beyond the brand's own letterforms), sized to a 24px band.
 */

const Visa = () => (
  <svg viewBox="0 0 48 32" role="img" aria-label="Visa" focusable="false">
    <rect width="48" height="32" rx="4" fill="#F4F6FB" />
    <path
      d="M20.4 21.2h-2.6l1.6-9.6h2.6l-1.6 9.6Zm-4.8-9.6-2.5 6.6-.3-1.5-.9-4.5s-.1-.6-.9-.6H6.9l-.1.2s.9.2 1.9.8l2.3 8.6h2.7l4.1-9.6h-2.2Zm17.7 9.6h2.4l-2.1-9.6h-2.1c-.7 0-.9.5-.9.5l-3.9 9.1h2.7l.5-1.5h3.3l.1 1.5Zm-2.9-3.5 1.4-3.7.8 3.7h-2.2Zm-3.1-3.7.4-2.1s-1.1-.4-2.3-.4c-1.3 0-4.3.6-4.3 3.2 0 2.5 3.4 2.5 3.4 3.8s-3 1.1-4 .3l-.4 2.2s1.1.5 2.8.5c1.7 0 4.3-.9 4.3-3.3 0-2.5-3.5-2.7-3.5-3.8 0-1.1 2.4-1 3.6-.4Z"
      fill="#1A1F71"
    />
  </svg>
);

const Mastercard = () => (
  <svg viewBox="0 0 48 32" role="img" aria-label="Mastercard" focusable="false">
    <rect width="48" height="32" rx="4" fill="#F4F6FB" />
    <circle cx="19.5" cy="16" r="8" fill="#EB001B" />
    <circle cx="28.5" cy="16" r="8" fill="#F79E1B" />
    <path
      d="M24 9.9a8 8 0 0 0 0 12.2 8 8 0 0 0 0-12.2Z"
      fill="#FF5F00"
    />
  </svg>
);

const Amex = () => (
  <svg viewBox="0 0 48 32" role="img" aria-label="American Express" focusable="false">
    <rect width="48" height="32" rx="4" fill="#1F72CD" />
    <text
      x="24"
      y="20.5"
      textAnchor="middle"
      fontFamily="Arial, Helvetica, sans-serif"
      fontSize="9"
      fontWeight="bold"
      fill="#FFFFFF"
      letterSpacing="0.5"
    >
      AMEX
    </text>
  </svg>
);

const CB = () => (
  <svg viewBox="0 0 48 32" role="img" aria-label="Carte Bancaire" focusable="false">
    <rect width="48" height="32" rx="4" fill="#F4F6FB" />
    <text
      x="24"
      y="21"
      textAnchor="middle"
      fontFamily="Arial, Helvetica, sans-serif"
      fontSize="11"
      fontWeight="bold"
      fill="#0F4C81"
      letterSpacing="0.5"
    >
      CB
    </text>
  </svg>
);

const CardBrands = () => (
  <span className="card-brand-marks">
    <Visa />
    <Mastercard />
    <Amex />
    <CB />
  </span>
);

export default CardBrands;
