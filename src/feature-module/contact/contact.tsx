import React, { useEffect, useState } from "react";
import AOS from "aos";
import "aos/dist/aos.css";
import { toast, ToastContainer } from "react-toastify";
import axios from "axios";
import BASE_URL from "../../config";
import "react-toastify/dist/ReactToastify.css";
import { Helmet } from "react-helmet";
import { useLanguage } from "../../core/context/LanguageContext";
import Header2 from "../common/header2";
import Footer from "../common/footer";

const Contact = () => {
  const { translations } = useLanguage();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    AOS.init({ duration: 1200, once: true });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      await axios.post(`${BASE_URL}/api/send-email`, {
        name,
        email,
        subject,
        message,
      });
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
      toast.success("Message sent successfully!");
    } catch (error) {
      console.error("There was an error sending the email!", error);
      toast.error("Failed to send message.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main-wrapper">
      <Header2 />
      <ToastContainer />
      <Helmet>
        <title>{translations.contact.pageTitle}</title>
        <meta name="description" content={translations.contact.description} />
        <link rel="canonical" href="https://cardnd.com/contact-us" />
      </Helmet>

      <section className="contact-section">
        <div className="container">
          <div
            className="form-info-area"
            data-aos="fade-down"
            data-aos-duration={1200}
            data-aos-delay="0.5"
          >
            <div className="row justify-content-center">
              <div className="col-lg-6 col-md-8">
                <form onSubmit={handleSubmit} className="text-center">
                  <div className="row">
                    <h1 className="mb-2">{translations.contact.formTitle}</h1>
                    <p className="text-muted mb-4" style={{ fontSize: 14 }}>
                      {translations?.contact?.issueNote ||
                        "Having an issue with a booking, payment, or your account? Contact us here or use the in-app live chat for urgent help."}
                    </p>

                    <div className="col-md-12">
                      <div className="input-block">
                        <label>
                          {translations.contact.name}{" "}
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="John Doe"
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-12">
                      <div className="input-block">
                        <label>
                          {translations.contact.email}{" "}
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          type="email"
                          className="form-control"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-12">
                      <div className="input-block">
                        <label>
                          {translations.contact.subject}{" "}
                          <span className="text-danger">*</span>
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="Subject"
                          required
                        />
                      </div>
                    </div>

                    <div className="col-md-12">
                      <div className="input-block">
                        <label>
                          {translations.contact.comments}{" "}
                          <span className="text-danger">*</span>
                        </label>
                        <textarea
                          className="form-control"
                          rows="4"
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Describe the issue or your request…"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn contact-btn mt-2"
                    disabled={loading}
                  >
                    {loading
                      ? translations.contact.sending
                      : translations.contact.sendButton}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Contact;
