import React, { useEffect } from "react";
import AOS from "aos";
import "aos/dist/aos.css";
import PropTypes from "prop-types";
import { useLanguage } from "../../../core/context/LanguageContext";

const List = ({ items }) => {
  if (!items || items.length === 0) return null;
  return (
    <ul data-aos="fade-down">
      {items.map((li, i) => (
        <li key={i}>{li}</li>
      ))}
    </ul>
  );
};
List.propTypes = {
  items: PropTypes.arrayOf(PropTypes.string),
};

const PrivacyPolicy = () => {
  const { translations } = useLanguage();
  const t = translations.privacy;

  useEffect(() => {
    AOS.init({ duration: 1200, once: true });
  }, []);

  return (
    <div className="main-wrapper">
      <div className="privacy-section">
        <div className="container">
          <div className="row">
            <div className="col-lg-12">
              <div className="terms-policy">
                <h1 data-aos="fade-down" className="mb-3">{t.pageTitle}</h1>
                <p data-aos="fade-down" className="text-muted">
                  {t.lastUpdatedLabel} {t.lastUpdatedDate}
                </p>

                <h3 data-aos="fade-down">{t.s1.title}</h3>
                <p data-aos="fade-down">{t.s1.body}</p>

                <h3 data-aos="fade-down">{t.s2.title}</h3>
                <List items={t.s2.bullets} />

                <h3 data-aos="fade-down">{t.s3.title}</h3>
                <List items={t.s3.bullets} />

                <h3 data-aos="fade-down">{t.s4.title}</h3>
                <List items={t.s4.bullets} />

                <h3 data-aos="fade-down">{t.s5.title}</h3>
                <List items={t.s5.bullets} />

                <h3 data-aos="fade-down">{t.s6.title}</h3>
                <List items={t.s6.bullets} />

                <h3 data-aos="fade-down">{t.s7.title}</h3>
                <p data-aos="fade-down">{t.s7.body}</p>

                <h3 data-aos="fade-down">{t.s8.title}</h3>
                <List items={t.s8.bullets} />

                <h3 data-aos="fade-down">{t.s9.title}</h3>
                <List items={t.s9.bullets} />

                <h3 data-aos="fade-down">{t.s10.title}</h3>
                <List items={t.s10.bullets} />

                <h3 data-aos="fade-down">{t.s11.title}</h3>
                <List items={t.s11.bullets} />

                <h3 data-aos="fade-down">{t.s12.title}</h3>
                <p data-aos="fade-down">{t.s12.body}</p>

                <h3 data-aos="fade-down">{t.s13.title}</h3>
                <p data-aos="fade-down">{t.s13.body}</p>

                <h3 data-aos="fade-down">{t.s14.title}</h3>
                <p data-aos="fade-down">{t.s14.body}</p>

                <p data-aos="fade-down" className="text-muted" style={{ fontSize: 13 }}>
                  {t.disclaimer}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
