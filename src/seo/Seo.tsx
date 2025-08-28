// src/seo/Seo.tsx
import React from "react";
import { Helmet } from "react-helmet";

// type AltMap = Record<string, string>;
// src/seo/Seo.tsx
interface Props {
  lang: "fr" | "ar" | "en";
  title: string;
  description: string;
  canonical: string;
  alternates?: Record<string, string>;
  ogImage?: string;
  robots?: string;          // <— add this
}

export default function Seo({...props}: Props) {
  const { lang, title, description, canonical, alternates = {}, ogImage, robots } = props;
  return (
    <Helmet htmlAttributes={{ lang }}>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      {robots && <meta name="robots" content={robots} />}   {/* <— add */}
      {Object.entries(alternates).map(([hreflang, href]) => (
        <link key={hreflang} rel="alternate" hrefLang={hreflang} href={href} />
      ))}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Cardnd" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      {ogImage && <meta property="og:image" content={ogImage} />}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      {ogImage && <meta name="twitter:image" content={ogImage} />}
    </Helmet>
  );
}
