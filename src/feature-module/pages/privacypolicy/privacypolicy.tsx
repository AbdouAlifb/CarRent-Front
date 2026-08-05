import React, { useEffect, useMemo, useState } from "react";
import AOS from "aos";
import "aos/dist/aos.css";
import "./privacypolicy.css";
import { useLanguage } from "../../../core/context/LanguageContext";

/* ── Types ───────────────────────────────────────────────────────────────── */
type Group = { title: string; bullets: string[] };

type Section = {
  /** Anchor id — stable, so `#section-7` can be linked from a store listing. */
  id: string;
  /** Display number as it appears in the policy ("7"). */
  num: string;
  /** Section heading with its leading "7) " stripped. */
  label: string;
  body?: string;
  bullets?: string[];
  intro?: string;
  groups?: Group[];
  outro?: string;
  stripeLinkLabel?: string;
  stripeLinkUrl?: string;
  /** The online-payment section, rendered with extra emphasis. */
  key?: boolean;
};

/* ── Text helpers ────────────────────────────────────────────────────────── */

/** "7) Paiement en ligne" → { num: "7", label: "Paiement en ligne" } */
export const splitTitle = (title: string): { num: string; label: string } => {
  const match = /^\s*(\d+)\)\s*(.*)$/.exec(title || "");
  return match
    ? { num: match[1], label: match[2] }
    : { num: "", label: title || "" };
};

const URL_OR_EMAIL = /(https?:\/\/[^\s,;)]+|[\w.+-]+@[\w-]+\.[\w.-]+)/g;

export type LinkToken =
  | { kind: "text"; text: string }
  | { kind: "url" | "email"; value: string; trailing: string };

/**
 * Splits policy prose into plain text and linkable tokens. Sentence
 * punctuation is peeled off the match: "écrivez à support@cardnd.com." must
 * yield the address WITHOUT the final dot, or the mailto: does not resolve.
 */
export const tokenizeLinks = (text: string): LinkToken[] =>
  (text || "")
    .split(URL_OR_EMAIL)
    .filter(Boolean)
    .map((part) => {
      const isUrl = /^https?:\/\//.test(part);
      const isEmail = !isUrl && part.includes("@") && !part.startsWith("@");
      if (!isUrl && !isEmail) return { kind: "text", text: part } as LinkToken;
      const trailing = /[.,;:]+$/.exec(part);
      return {
        kind: isUrl ? "url" : "email",
        value: trailing ? part.slice(0, -trailing[0].length) : part,
        trailing: trailing ? trailing[0] : "",
      } as LinkToken;
    });

/**
 * Policy text carries bare URLs and support addresses inline. A reviewer (and a
 * user chasing their data rights) should be able to click them, so they are
 * turned into real links at render time rather than duplicated as separate
 * translation keys.
 */
const Linkify: React.FC<{ text: string }> = ({ text }) => {
  const tokens = useMemo(() => tokenizeLinks(text), [text]);
  return (
    <>
      {tokens.map((token, i) => {
        if (token.kind === "text") {
          return <React.Fragment key={i}>{token.text}</React.Fragment>;
        }
        return (
          <React.Fragment key={i}>
            {token.kind === "url" ? (
              <a href={token.value} target="_blank" rel="noopener noreferrer">
                {token.value}
              </a>
            ) : (
              <a href={`mailto:${token.value}`}>{token.value}</a>
            )}
            {token.trailing}
          </React.Fragment>
        );
      })}
    </>
  );
};

const Bullets: React.FC<{ items?: string[] }> = ({ items }) => {
  if (!items || items.length === 0) return null;
  return (
    <ul className="pp-list">
      {items.map((li, i) => (
        <li key={i}>
          <span>
            <Linkify text={li} />
          </span>
        </li>
      ))}
    </ul>
  );
};

/* ── Icons ───────────────────────────────────────────────────────────────── */
const IconCalendar = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const IconShield = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const IconLock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconCheck = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const IconAlert = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const IconExternal = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

/* ── Page ────────────────────────────────────────────────────────────────── */
const PrivacyPolicy: React.FC = () => {
  const { translations } = useLanguage();
  const t: any = translations.privacy;
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    AOS.init({ duration: 800, once: true });
  }, []);

  /**
   * The policy is one long document; the sections come from the translation
   * bundle in reading order. `payments` sits between s6 and s7 because it is
   * section 7 — the numbering lives in the titles themselves, so this array is
   * the only place that encodes the order.
   */
  const sections: Section[] = useMemo(() => {
    if (!t) return [];

    const flat = (key: string): Section | null => {
      const raw = t[key];
      if (!raw) return null;
      const { num, label } = splitTitle(raw.title);
      return {
        id: `section-${num || key}`,
        num,
        label,
        body: raw.body,
        bullets: raw.bullets,
      };
    };

    const payments = (): Section | null => {
      const raw = t.payments;
      if (!raw) return null;
      const { num, label } = splitTitle(raw.title);
      return {
        id: `section-${num || "payments"}`,
        num,
        label,
        intro: raw.intro,
        groups: raw.groups,
        outro: raw.outro,
        stripeLinkLabel: raw.stripeLinkLabel,
        stripeLinkUrl: raw.stripeLinkUrl,
        key: true,
      };
    };

    const ordered = [
      flat("s1"),
      flat("s2"),
      flat("s3"),
      flat("s4"),
      flat("s5"),
      flat("s6"),
      payments(),
      flat("s7"),
      flat("s8"),
      flat("s9"),
      flat("s10"),
      flat("s11"),
      flat("s12"),
      flat("s13"),
      flat("s14"),
    ];
    return ordered.filter(Boolean) as Section[];
  }, [t]);

  /* Scroll-spy: highlight the section currently being read in the sidebar. */
  useEffect(() => {
    if (sections.length === 0) return undefined;
    if (typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      // Bias the band to the top of the viewport so the active item tracks what
      // the reader is actually looking at, not what is merely on screen.
      { rootMargin: "-96px 0px -55% 0px", threshold: 0 }
    );

    const nodes = sections
      .map((s) => document.getElementById(s.id))
      .filter(Boolean) as HTMLElement[];
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [sections]);

  if (!t) return null;

  const paymentsSection = sections.find((s) => s.key);

  return (
    <div className="main-wrapper">
      {/* ── Hero ── */}
      <div className="pp-hero" data-aos="fade-down">
        <div className="pp-hero-inner">
          <div className="pp-badge">
            <IconCheck />
            {t.hero?.badge}
          </div>
          <h1>{t.pageTitle}</h1>
          {t.hero?.subtitle && <p className="pp-hero-sub">{t.hero.subtitle}</p>}
          <div className="pp-hero-meta">
            <span>
              <IconCalendar />
              {t.lastUpdatedLabel}{" "}
              <span className="pp-meta-strong">{t.lastUpdatedDate}</span>
            </span>
            {t.hero?.audience && (
              <span>
                <IconShield />
                {t.hero.audience}
              </span>
            )}
            {paymentsSection && (
              <a className="pp-trust-chip" href={`#${paymentsSection.id}`}>
                <IconLock />
                {t.hero?.paymentChip}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="pp-page">
        <div className="pp-layout">
          {/* ── Table of contents ── */}
          <nav className="pp-toc" data-aos="fade-right">
            <div className="pp-toc-inner">
              <p className="pp-toc-title">{t.tocTitle}</p>
              <ul className="pp-toc-list">
                {sections.map((section) => {
                  const classes = [
                    section.id === activeId ? "is-active" : "",
                    section.key ? "is-key" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <li key={section.id}>
                      <a href={`#${section.id}`} className={classes}>
                        <span className="pp-toc-num">{section.num}</span>
                        <span>{section.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>

          {/* ── Sections ── */}
          <div className="pp-content">
            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className={`pp-section${section.key ? " pp-section-key" : ""}`}
                data-aos="fade-up"
              >
                <h2 className="pp-section-title">
                  <span className="pp-num">{section.num}</span>
                  {section.label}
                </h2>

                {section.body && (
                  <p>
                    <Linkify text={section.body} />
                  </p>
                )}

                {section.intro && (
                  <p className="pp-intro">
                    <Linkify text={section.intro} />
                  </p>
                )}

                <Bullets items={section.bullets} />

                {section.groups && (
                  <div className="pp-groups">
                    {section.groups.map((group, i) => (
                      <div className="pp-group" key={i}>
                        <p className="pp-group-title">{group.title}</p>
                        <Bullets items={group.bullets} />
                      </div>
                    ))}
                  </div>
                )}

                {section.stripeLinkUrl && (
                  <a
                    className="pp-extlink"
                    href={section.stripeLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <IconExternal />
                    {section.stripeLinkLabel || section.stripeLinkUrl}
                  </a>
                )}

                {section.outro && (
                  <div className="pp-callout">
                    <IconAlert />
                    <span>
                      <Linkify text={section.outro} />
                    </span>
                  </div>
                )}
              </section>
            ))}

            <div className="pp-footer-note" data-aos="fade-up">
              <p>{t.disclaimer}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
