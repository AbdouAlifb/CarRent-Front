import React, { useState, useEffect } from "react";
import { Calendar } from "primereact/calendar";
import { PrimeReactProvider } from "primereact/api";
import "../../../style/scss/components/EditProfileModal.scss";
import { useLanguage } from "../../../core/context/LanguageContext";

interface Client {
  _id: string;
  clientname: string;
  email: string;
  dateOfBirth?: string;
  phoneNumber?: string;
  profilePicture?: string;
  createdAt: string;
}

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: Client | null;
  onUpdate: (client: Client) => void;
}

const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  client,
  onUpdate,
}) => {
  const [formData, setFormData] = useState({
    dateOfBirth: null as Date | null,
    phoneNumber: "",
  });
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
    const { translations } = useLanguage();

  const getMaxDate = () => {
    const today = new Date();
    return new Date(
      today.getFullYear() - 18,
      today.getMonth(),
      today.getDate()
    );
  };

  useEffect(() => {
    if (client && isOpen) {
      setFormData({
        dateOfBirth: client.dateOfBirth ? new Date(client.dateOfBirth) : null,
        phoneNumber: client.phoneNumber || "",
      });

      if (client.profilePicture) {
        if (client.profilePicture.startsWith("http")) {
          setPreviewUrl(client.profilePicture);
        } else {
          const apiUrl =
            process.env.REACT_APP_API_URL || "http://localhost:5001";
          setPreviewUrl(
            `${apiUrl}/uploads/profile-pictures/${client.profilePicture}`
          );
        }
      } else {
        setPreviewUrl("");
      }

      setError("");
    }
  }, [client, isOpen]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const handlePhoneNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    let cleaned = value.replace(/\D/g, "");

    if (cleaned.startsWith("212")) {
      cleaned = cleaned.substring(3);
    }

    cleaned = cleaned.substring(0, 9);

    const displayValue = cleaned ? `+212 ${cleaned}` : "";

    setFormData((prev) => ({ ...prev, phoneNumber: displayValue }));
  };

  const handleDateChange = (e: { value: Date | null }) => {
    setFormData((prev) => ({ ...prev, dateOfBirth: e.value }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setProfilePicture(file);

    if (file) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(client?.profilePicture || "");
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type.startsWith("image/")) {
        setProfilePicture(file);
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
      }
    }
  };

  const handleRemovePicture = (e: React.MouseEvent) => {
    e.stopPropagation();
    setProfilePicture(null);
    setPreviewUrl("");
    const fileInput = document.getElementById(
      "profilePictureInput"
    ) as HTMLInputElement;
    if (fileInput) fileInput.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("jwt_token");
      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5001";

      const formDataToSend = new FormData();

      if (formData.dateOfBirth) {
        formDataToSend.append(
          "dateOfBirth",
          formData.dateOfBirth.toISOString().split("T")[0]
        );
      }
      formDataToSend.append("phoneNumber", formData.phoneNumber);

      if (profilePicture) {
        formDataToSend.append("profilePicture", profilePicture);
      } else if (!previewUrl && client?.profilePicture) {
        formDataToSend.append("removeProfilePicture", "true");
      }

      const response = await fetch(`${apiUrl}/api/client/auth/profile/update`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formDataToSend,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || translations.Profile.ProfileModal.error);
      }

      const data = await response.json();
      onUpdate(data.client);
      onClose();
    } catch (err: any) {
      setError(err.message || translations.Profile.ProfileModal.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="edit-profile-modal__overlay" onClick={onClose}>
      <div
        className="edit-profile-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="edit-profile-modal__header">
          <h2>{translations.Profile.ProfileModal.title}</h2>
          <button
            onClick={onClose}
            className="edit-profile-modal__close-button"
          >
            ×
          </button>
        </div>

        {error && (
          <div className="edit-profile-modal__error">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="edit-profile-modal__form">
          {/* Profile Picture Upload */}
          <div className="form-group">
            <label className="form-label">{translations.Profile.ProfileModal.picture}</label>
            <div className="edit-profile-modal__picture-upload">
              <div
                className={`upload-area ${
                  isDragOver ? "upload-area--dragover" : ""
                }`}
                onClick={() =>
                  document.getElementById("profilePictureInput")?.click()
                }
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="avatar-preview"
                  />
                ) : (
                  <div className="avatar-placeholder">📷</div>
                )}
                <span className="upload-text">
                  {translations.Profile.ProfileModal.upload}
                  <small>{translations.Profile.ProfileModal.upload2}</small>
                </span>
                <input
                  id="profilePictureInput"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden-input"
                />
              </div>
              {previewUrl && (
                <button
                  type="button"
                  onClick={handleRemovePicture}
                  className="remove-button"
                  title="Remove picture"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Date of Birth */}
          <div className="form-group">
            <label className="form-label">{translations.Profile.ProfileModal.date}</label>
            <div className="edit-profile-modal__calendar-wrapper">
              <PrimeReactProvider>
                <Calendar
                  value={formData.dateOfBirth}
                  onChange={handleDateChange}
                  maxDate={getMaxDate()}
                  placeholder="Select your date of birth"
                  showIcon={false}
                  className="custom-calendar"
                  dateFormat="dd/mm/yy"
                  yearRange="1900:2025"
                  changeMonth
                  changeYear
                />
              </PrimeReactProvider>
            </div>
          </div>

          {/* Phone Number */}
          <div className="form-group form-group--last">
            <label className="form-label">{translations.Profile.ProfileModal.phone}</label>
            <input
              type="tel"
              name="phoneNumber"
              value={formData.phoneNumber}
              onChange={handlePhoneNumberChange}
              placeholder="+212 XXXXXXXXX"
              className="form-input"
              maxLength={15}
            />
          </div>

          {/* Form Actions */}
          <div className="edit-profile-modal__actions">
            <button
              type="button"
              onClick={onClose}
              className="btn btn--secondary"
              disabled={loading}
            >
              {translations.Profile.ProfileModal.cancel}
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={loading}
            >
              {loading ? translations.Profile.ProfileModal.saving : translations.Profile.ProfileModal.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProfileModal;