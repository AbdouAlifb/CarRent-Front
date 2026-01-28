/*  src/feature-module/pages/becamepartner.tsx
    Version sans i18n : tout le contenu est directement écrit en français
    ———————————————————————————————————————————————————————————— */

import React, { useState, useEffect } from "react";
import Aos from "aos";
import { Helmet } from "react-helmet";
import { Dropdown } from "primereact/dropdown";
import { Dialog } from "primereact/dialog";
import { toast, ToastContainer } from "react-toastify";
import axios from "axios";
import { useLanguage } from "../../core/context/LanguageContext";
import Header2 from "../common/header2";
import Footer from "../common/footer";
import { cities ,getZonesForCity } from "../../core/data/dest_time/dest_time";
import BASE_URL from "../../config";

import partner1 from "../../assets/imgs/joinus/partner1.png";
import partner2 from "../../assets/imgs/joinus/partner2.jpeg";
import partner3 from "../../assets/imgs/joinus/partner3.jpeg";
import {
  getStoredToken,
  isTokenExpired,
  decodeJwt,
} from "../../core/utils/jwt";
import "../../style/scss/pages/became-partner.scss";
import { useAuth } from "../../core/context/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { trackAgencyLead } from '../../analytics/metaPixel';
const btnWrapStyle: React.CSSProperties = {
  display: "flex",
  gap: 12,
  justifyContent: "center",
  marginTop: 8,
  flexWrap: "wrap",
};

// const CITY_ZONES: Record<string, { label: string; value: string }[]> = {
//   Marrakech: [
//     { label: "Guéliz", value: "Gueliz" },
//     { label: "Hivernage", value: "Hivernage" },
//     { label: "M’Hamid", value: "Mhamid" },
//     { label: "Médina", value: "Medina" },
//     { label: "Sidi Ghanem", value: "Sidi Ghanem" },
//     { label: "Massira", value: "Massira" },
//     { label: "Agdal", value: "Agdal" },
//     { label: "Targa", value: "Targa" },
//   ],
//   Casablanca: [
//     { label: "Maarif", value: "Maarif" },
//     { label: "Gauthier", value: "Gauthier" },
//     { label: "Ain Diab", value: "Ain Diab" },
//     { label: "Sidi Maarouf", value: "Sidi Maarouf" },
//     { label: "Anfa", value: "Anfa" },
//   ],
//   Rabat: [
//     { label: "Agdal", value: "Agdal" },
//     { label: "Hay Riad", value: "Hay Riad" },
//     { label: "Océan", value: "Ocean" },
//     { label: "Yacoub El Mansour", value: "Yacoub El Mansour" },
//   ],
//   // … add others gradually
// };
const primaryBtnStyle: React.CSSProperties = {
  padding: "12px 20px",
  minWidth: 140,
  borderRadius: 10,
  background: "#22c55e",          // green
  color: "#fff",
  border: "1px solid #16a34a",
  fontWeight: 600,
  fontSize: 14,
  lineHeight: "20px",
  cursor: "pointer",
  boxShadow: "0 4px 12px rgba(34,197,94,0.18)",
  transition: "all .2s ease",
};

const secondaryBtnStyle: React.CSSProperties = {
  padding: "12px 20px",
  minWidth: 140,
  borderRadius: 10,
  background: "#ffffff",
  color: "#111827",
  border: "1px solid #d1d5db",
  fontWeight: 600,
  fontSize: 14,
  lineHeight: "20px",
  cursor: "pointer",
  boxShadow: "0 1px 3px rgba(0,0,0,.08)",
  transition: "all .2s ease",
};
const BecamePartner: React.FC = () => {
  const { translations } = useLanguage();
  const steps = [
    {
      img: partner1,
      title: translations.joinUs.steps.signup.title,
      desc: translations.joinUs.steps.signup.desc,
    },
    {
      img: partner2,
      title: translations.joinUs.steps.listCars.title,
      desc: translations.joinUs.steps.listCars.desc,
    },
    {
      img: partner3,
      title: translations.joinUs.steps.finish.title,
      desc: translations.joinUs.steps.finish.desc,
    },
  ];
const [showSuccess, setShowSuccess] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
const { isAuthenticated, client } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({
    agencyName: "",
    managerName: "",
    phoneNumbers: [""],
    capacity: "",
    email: "",
    city: "",
    zone: "",
    address: "",
    agencyType: "cars",
  });
   const [managerAvatar, setManagerAvatar] = useState<File | null>(null);
  const openModal = () => {
    if (!isAuthenticated) {
      navigate("/authentication/login", {
        state: { from: location.pathname }, // return here after login
      });
      return;
    }
    setShowModal(true);
  };
  /* --------------------- handlers --------------------- */
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((d) => ({ ...d, [name]: value }));
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => { // NEW
    const f = e.target.files?.[0] || null;
    setManagerAvatar(f);
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const token = getStoredToken();

      // ----- DEBUG LOGS -----
      console.log("[Partner] isAuthenticated =", isAuthenticated);
      console.log("[Partner] token present =", !!token);
      if (token) {
        const decoded = decodeJwt(token) as any;
        console.log(
          "[Partner] token.exp =",
          decoded?.exp,
          " now =",
          Math.floor(Date.now() / 1000)
        );
        console.log("[Partner] token expired? ", isTokenExpired(token));
        console.log(
          "[Partner] token.sub/clientId =",
          decoded?.clientId || decoded?.sub
        );
      }
      // ----------------------

      if (!token || isTokenExpired(token)) {
        // force re-login if missing/expired
        toast.info("Votre session a expiré. Veuillez vous reconnecter.");
        navigate("/authentication/login", {
          state: { from: location.pathname },
        });
        return;
      }
      const fd = new FormData();
       Object.entries(formData).forEach(([k, v]) => {

        if (k === "phoneNumbers" && Array.isArray(v)) {
          v.forEach(p => fd.append("phoneNumbers[]", p));
        } else {
          fd.append(k, String(v));
        }
      });

      if (managerAvatar) fd.append("managerAvatar", managerAvatar); // field name expected by backend
      const res = await axios.post(`${BASE_URL}/api/agencyRequests`, fd, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 201) {
        // toast.success("Demande envoyée ! Nous vous contacterons très vite.");
        setFormData({
          agencyName: "",
          managerName: "",
         phoneNumbers: [""],
          capacity: "",
          email: "",
          city: "",
          zone: "",
          address: "",
          agencyType: "cars",
        });
        setManagerAvatar(null);
          setShowModal(false);

            setShowSuccess(true);
              const eventId = crypto?.randomUUID?.() || String(Date.now());

 trackAgencyLead(
  {
    city: formData.city,
    agency_name: formData.agencyName,
    manager_name: formData.managerName,
  },
  eventId
);
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ??
          "Oups, une erreur est survenue. Veuillez réessayer."
      );
    } finally {
      setSubmitting(false);
    }
  };
  /* ---------------------------------------------------- */

  useEffect(() => {
    Aos.init({ duration: 1000, once: true });
  }, []);
  useEffect(() => {
    if (showModal && client) {
      setFormData((d) => ({
        ...d,
        managerName: d.managerName || client.clientname || "",
      email: d.email || client.email || "",
      }));
    }
  }, [showModal, client]);
  const handlePhoneChange = (idx: number, v: string) => {
  setFormData(d => {
    const next = [...d.phoneNumbers];
    next[idx] = v;
    return { ...d, phoneNumbers: next };
  });
};
const addPhone = () =>
  setFormData(d => ({ ...d, phoneNumbers: [...d.phoneNumbers, ""] }));
const removePhone = (idx: number) =>
  setFormData(d => {
    const next = d.phoneNumbers.filter((_, i) => i !== idx);
    return { ...d, phoneNumbers: next.length ? next : [""] };
  });

  return (
    <>
      <Header2 />

      <Helmet>
        <title>{translations.joinUs.helmet.title}</title>
        <meta
          name="description"
          content={translations.joinUs.helmet.description}
        />
        <link rel="canonical" href="https://cardnd.com/join-us" />
      </Helmet>

      {/* ---------- HERO / ÉTAPES ---------- */}
      <section className="partner-hero">
        <div className="container hero-grid" data-aos="fade-up">
          {/* Gauche — Titre */}
          <div className="hero-headline">
            <h1>
              {translations.joinUs.hero.titleLineOne}
              <br />
              <span>{translations.joinUs.hero.titleLineTwo}</span>
            </h1>
          </div>

          {/* Droite — 3 étapes */}
          <ol className="step-list">
            {steps.map((s, i) => (
              <li key={i} className="step-item">
                <div className="step-text">
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
                <img src={s.img} alt="" className="step-img" />
              </li>
            ))}
          </ol>
        </div>

        {/* CTA fixe */}
      </section>
      <section className="get-started-bar">
        <div className="container">
          <button className="cta-btn" onClick={openModal}>
            {translations.joinUs.buttons.getStarted}
          </button>
        </div>
      </section>
      {/* ---------- MODAL FORMULAIRE ---------- */}
      <Dialog
        header={translations.joinUs.form.formTitle}
        visible={showModal}
        className="partner-dialog"
        modal
        breakpoints={{ "960px": "75vw", "640px": "95vw" }}
        style={{ width: "40vw" }} /* desktop width */
        blockScroll
        onHide={() => setShowModal(false)}
      >
        <form className="partner-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <input
              name="agencyName"
              placeholder={translations.joinUs.form.AgencyName}
              value={formData.agencyName}
              onChange={handleInputChange}
              required
            />
            <input
              name="managerName"
              placeholder={translations.joinUs.form.managerName}
              value={formData.managerName}
              onChange={handleInputChange}
              required
            />

            <input
              type="email"
              name="email"
              placeholder={translations.joinUs.form.email}
              value={formData.email}
              onChange={handleInputChange}
              required
            />

 {/* Phone numbers (dynamic list) */}
 <div className="phones-group">
   {formData.phoneNumbers.map((p, idx) => (
     <div key={idx} className="phone-row" style={{ display: "flex", gap: 8 }}>
       <input
         type="tel"
         placeholder={`${translations.joinUs?.form?.phoneNumber ?? "Téléphone"} ${idx === 0 ? "(principal)" : ""}`}
        value={p}
         onChange={(e) => handlePhoneChange(idx, e.target.value)}
         required={idx === 0}
         style={{ flex: 1 }}
       />
       {idx === formData.phoneNumbers.length - 1 && (
         <button type="button" onClick={addPhone} className="btn btn-light">＋</button>
       )}
       {formData.phoneNumbers.length > 1 && (
         <button type="button" onClick={() => removePhone(idx)} className="btn btn-light">—</button>
       )}
     </div>
   ))}
 </div>

            <input
              type="number"
              name="capacity"
              placeholder={translations.joinUs.form.capacity}
              value={formData.capacity}
              onChange={handleInputChange}
              required
            />
<label className="file-upload">
  <input
    type="file"
    name="managerAvatar"
    accept="image/*"
    onChange={handleFileChange}
  />
  <span>📷 Upload manager photo</span>
</label>

           <Dropdown
              value={formData.city}
              options={cities}
              optionLabel="name"
              optionValue="value"
              placeholder={translations.joinUs.form.selectCity}
              onChange={(e) =>
                setFormData((d) => ({ ...d, city: e.value as string }))
              }
              className="w-100"
            />
          <Dropdown
            value={formData.zone}
            options={getZonesForCity(formData.city)}
            optionLabel="label"
            optionValue="value"
            placeholder={translations.joinUs?.form?.selectZone ?? "Sélectionnez la zone"}
            onChange={(e) => setFormData((d) => ({ ...d, zone: e.value as string }))}
            className="w-100"
            disabled={!formData.city}
          />

            <input
              name="address"
              placeholder={translations.joinUs.form.address}
              value={formData.address}
              onChange={handleInputChange}
              required
            />

            <Dropdown
              value={formData.agencyType}
              options={[
                { label: "Cars Agency", value: "cars" },
                { label: "Bikes Agency", value: "bikes" }
              ]}
              optionLabel="label"
              optionValue="value"
              placeholder="Select Agency Type"
              onChange={(e) =>
                setFormData((d) => ({ ...d, agencyType: e.value as string }))
              }
              className="w-100"
            />
          </div>

          <button type="submit" className="submit-btn" disabled={submitting}>
            {translations.joinUs.form.buttons.submit}
          </button>
        </form>
      </Dialog>
      <Dialog
  visible={showSuccess}
  onHide={() => setShowSuccess(false)}
  modal
  className="partner-dialog success-dialog"
  header="" /* no header, clean card */
  blockScroll
  breakpoints={{ "960px": "75vw", "640px": "95vw" }}
  style={{ width: "40vw", textAlign: "center" }}
>
  <div style={{ padding: 24 }}>
    {/* check icon */}
    <div style={{ display: "inline-flex", width: 72, height: 72, borderRadius: "50%", background: "#E8F5E9", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
      <i className="bx bx-check" style={{ fontSize: 36, color: "#2E7D32" }}></i>
    </div>

    <h3 style={{ margin: "0 0 6px" }}>{translations.joinUs.successModal.title}</h3>
    <div style={{ color: "#6b7280", marginBottom: 8 }}>{translations.joinUs.successModal.subtitle}</div>
    <p style={{ color: "#6b7280", marginBottom: 20 }}>{translations.joinUs.successModal.desc}</p>

   <div style={btnWrapStyle}>
  <button
    type="button"
    style={primaryBtnStyle}
    onClick={() => setShowSuccess(false)}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = "translateY(-1px)";
      e.currentTarget.style.background = "#16a34a";
      e.currentTarget.style.boxShadow = "0 8px 20px rgba(34,197,94,0.25)";
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = "none";
      e.currentTarget.style.background = "#22c55e";
      e.currentTarget.style.boxShadow = "0 4px 12px rgba(34,197,94,0.18)";
    }}
  >
    {translations.joinUs.successModal.ctaPrimary}
  </button>

  <button
    type="button"
    style={secondaryBtnStyle}
    onClick={() => navigate("/")}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = "translateY(-1px)";
      e.currentTarget.style.borderColor = "#9ca3af";
      e.currentTarget.style.boxShadow = "0 6px 16px rgba(0,0,0,.10)";
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = "none";
      e.currentTarget.style.borderColor = "#d1d5db";
      e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,.08)";
    }}
  >
    {translations.joinUs.successModal.ctaSecondary}
  </button>
</div>

  </div>
</Dialog>

      <Footer />
      <ToastContainer />
    </>
  );
};

export default BecamePartner;
