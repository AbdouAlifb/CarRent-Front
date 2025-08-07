import React, { useState, useEffect } from "react";
// import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import Aos from "aos";
import { Helmet } from "react-helmet";
import { Dropdown } from "primereact/dropdown";
import BASE_URL from "../../config";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useLanguage } from "../../core/context/LanguageContext";
import "../../style/scss/pages/became-partner.scss";
import { cities } from "../../core/data/dest_time/dest_time";
import Footer from "../common/footer";
import Header2 from "../common/header2";

const BecamePartner = () => {
  const { translations } = useLanguage();
  const [formData, setFormData] = useState({
    managerName: "",
    phoneNumber: "",
    capacity: "",
    email: "",
    city: "",
    address: "",
  });

  // Handle form field changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(
        `${BASE_URL}/api/agencyRequests`,
        formData
      );
      console.log("Backend response:", response);

      if (response.status === 201) {
        toast.success("Agency request created successfully!");
        // Reset form after successful submission
        setFormData({
          managerName: "",
          phoneNumber: "",
          capacity: "",
          email: "",
          city: "",
          address: "",
        });
      } else {
        toast.error("Failed to create agency request.");
      }
    } catch (error) {
      if (error.response?.status === 409) {
        toast.error(
          error.response.data.message || "Email address already used."
        );
      } else {
        toast.error("An error occurred during submission. Please try again.");
      }
    }
  };

  useEffect(() => {
    Aos.init({ duration: 1200, once: true });
  }, []);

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

      <section className="partner-form-section">
        <div className="container">
          <div className="partner-form-wrapper">
            {/* Welcome Header */}
            <div className="welcome-header" data-aos="fade-down">
              <h1 className="welcome-title">{translations.joinUs.form.Title}, Cardnd!</h1>
              {/* <h2 className="form-title">{translations.joinUs.form.formTitle}</h2> */}
              <p className="form-subtitle">
                {translations.joinUs.form.formTitle}.
              </p>
            </div>

            {/* Partner Registration Form */}
            <div className="partner-form-container" data-aos="fade-up">
              <form onSubmit={handleSubmit} className="partner-form">
                <div className="form-grid">
                  {/* Manager Name */}
                  <div className="form-group">
                    <label htmlFor="managerName" className="form-label">
                      {translations.joinUs.form.managerNameLabel}{" "}
                      <span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      id="managerName"
                      name="managerName"
                      className="form-control"
                      placeholder={
                        translations.joinUs.form.managerNamePlaceholder
                      }
                      value={formData.managerName}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Email */}
                  <div className="form-group">
                    <label htmlFor="email" className="form-label">
                      {translations.joinUs.form.emailLabel}{" "}
                      <span className="required">*</span>
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      className="form-control"
                      placeholder={translations.joinUs.form.emailPlaceholder}
                      value={formData.email}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Phone Number */}
                  <div className="form-group">
                    <label htmlFor="phoneNumber" className="form-label">
                      {translations.joinUs.form.phoneNumberLabel}{" "}
                      <span className="required">*</span>
                    </label>
                    <input
                      type="tel"
                      id="phoneNumber"
                      name="phoneNumber"
                      className="form-control"
                      placeholder={
                        translations.joinUs.form.phoneNumberPlaceholder
                      }
                      value={formData.phoneNumber}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Capacity */}
                  <div className="form-group">
                    <label htmlFor="capacity" className="form-label">
                      {translations.joinUs.form.capacityLabel}{" "}
                      <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      id="capacity"
                      name="capacity"
                      className="form-control"
                      placeholder={translations.joinUs.form.capacityPlaceholder}
                      value={formData.capacity}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* City */}

                  <div className="form-group">
                    <label htmlFor="city" className="form-label">
                      {translations.joinUs.form.selectCity}{" "}
                      <span className="required">*</span>
                    </label>
                    <Dropdown
                      id="city"
                      name="city"
                      value={formData.city}
                      onChange={(e) =>
                          setFormData((d) => ({ ...d, city: e.value }))    
                        }                      
                      options={cities}
                      optionLabel="name"
                      optionValue="name" 
                      placeholder={translations.joinUs.form.selectCity}
                      className="w-100"
                      required
                    />

                  </div>

                  {/* Address */}
                  <div className="form-group">
                    <label htmlFor="address" className="form-label">
                      {translations.joinUs.form.addressLabel}<span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      id="address"
                      name="address"
                      className="form-control"
                      placeholder={translations.joinUs.form.addressPlaceholder}
                      value={formData.address}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                {/* Submit Button */}
                <div className="form-submit">
                  <button type="submit" className="submit-btn">
                    {translations.joinUs.form.buttons.submit}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
      <Footer />

      <ToastContainer />
    </>
  );
};

export default BecamePartner;
