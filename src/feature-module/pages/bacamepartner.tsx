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

import Header2 from "../common/header2";
import Footer from "../common/footer";
import { cities } from "../../core/data/dest_time/dest_time";
import BASE_URL from "../../config";

import partner1 from "../../assets/imgs/joinus/partner1.jpeg";
import partner2 from "../../assets/imgs/joinus/partner2.jpeg";
import partner3 from "../../assets/imgs/joinus/partner3.jpeg";
import { getStoredToken, isTokenExpired, decodeJwt } from "../../core/utils/jwt";
import "../../style/scss/pages/became-partner.scss";
 import { useAuth } from "../../core/context/AuthContext";
 import { useNavigate, useLocation } from "react-router-dom";
const steps = [
  {
    img: partner1,
    title: "Inscrivez-vous",
    desc: "Indiquez les informations de votre agence (nom, localisation). Notre équipe examinera ensuite votre demande.",
  },
  {
    img: partner2,
    title: "Ajoutez vos voitures (après validation)",
    desc: "Renseignez la marque, le prix et les règles applicables pour chaque véhicule.",
  },
  {
    img: partner3,
    title: "Finalisez",
    desc: "Une fois publiées, vos annonces peuvent commencer à recevoir et gérer des réservations.",
  },
];

const BecamePartner: React.FC = () => {
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
   const location = useLocation();
  const [formData, setFormData] = useState({
    agencyName: "",
    managerName: "",
    phoneNumber: "",
    capacity: "",
    email: "",
    city: "",
    address: "",
  });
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
     const token = getStoredToken();

     // ----- DEBUG LOGS -----
     console.log('[Partner] isAuthenticated =', isAuthenticated);
     console.log('[Partner] token present =', !!token);
     if (token) {
       const decoded = decodeJwt(token) as any;
       console.log('[Partner] token.exp =', decoded?.exp, ' now =', Math.floor(Date.now()/1000));
      console.log('[Partner] token expired? ', isTokenExpired(token));
      console.log('[Partner] token.sub/clientId =', decoded?.clientId || decoded?.sub);
     }
     // ----------------------

     if (!token || isTokenExpired(token)) {
       // force re-login if missing/expired
       toast.info("Votre session a expiré. Veuillez vous reconnecter.");
       navigate("/authentication/login", { state: { from: location.pathname } });
       return;
     }
      const res = await axios.post(
        `${BASE_URL}/api/agencyRequests`,
        formData, // NEVER include clientId; server reads from JWT
      { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.status === 201) {
        toast.success("Demande envoyée ! Nous vous contacterons très vite.");
        setFormData({
           agencyName: "",
          managerName: "",
          phoneNumber: "",
          capacity: "",
          email: "",
          city: "",
          address: "",
        });
        setShowModal(false);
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

  return (
    <>
      <Header2 />

      <Helmet>
        <title>Rejoignez CarDND – Devenez partenaire</title>
        <meta
          name="description"
          content="Devenez partenaire CarDND et louez vos véhicules simplement, en toute transparence."
        />
        <link rel="canonical" href="https://cardnd.com/join-us" />
      </Helmet>

      {/* ---------- HERO / ÉTAPES ---------- */}
      <section className="partner-hero">
        <div className="container hero-grid" data-aos="fade-up">
          {/* Gauche — Titre */}
          <div className="hero-headline">
            <h1>
              Il est facile de
              <br />
              <span>commencer sur Cardnd</span>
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
          <button
            className="cta-btn"
            onClick={openModal}
          >
            Commencer
          </button>
        </div>
      </section>
      {/* ---------- MODAL FORMULAIRE ---------- */}
      <Dialog
         header="Rejoignez notre réseau"
  visible={showModal}
  className="partner-dialog"
  modal
  breakpoints={{ "960px": "75vw", "640px": "95vw" }}
  style={{ width: "40vw" }}          /* desktop width */
  blockScroll
  onHide={() => setShowModal(false)}
      >
        <form className="partner-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <input
              name="agencyName"
              placeholder="Nom commercial de l’agence"
              value={formData.agencyName}
              onChange={handleInputChange}
              required
            />
            <input
              name="managerName"
              placeholder="Nom du responsable d'agence"
              value={formData.managerName}
              onChange={handleInputChange}
              required
            />

            <input
              type="email"
              name="email"
              placeholder="E-mail"
              value={formData.email}
              onChange={handleInputChange}
              required
            />

            <input
              type="tel"
              name="phoneNumber"
              placeholder="Numéro de téléphone"
              value={formData.phoneNumber}
              onChange={handleInputChange}
              required
            />

            <input
              type="number"
              name="capacity"
              placeholder="Taille de votre flotte"
              value={formData.capacity}
              onChange={handleInputChange}
              required
            />

            <Dropdown
              value={formData.city}
              options={cities}
              optionLabel="name"
              optionValue="name"
              placeholder="Sélectionnez une ville"
              onChange={(e) =>
                setFormData((d) => ({ ...d, city: e.value as string }))
              }
              className="w-100"
            />

            <input
              name="address"
              placeholder="Adresse complète"
              value={formData.address}
              onChange={handleInputChange}
              required
            />
          </div>

          <button type="submit" className="submit-btn" disabled={submitting}>
            Envoyer
          </button>
        </form>
      </Dialog>

      <Footer />
      <ToastContainer />
    </>
  );
};

export default BecamePartner;
