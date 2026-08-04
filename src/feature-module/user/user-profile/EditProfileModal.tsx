import React, { useState, useEffect } from "react";
import { Calendar } from "primereact/calendar";
import { PrimeReactProvider } from "primereact/api";
import "../../../style/scss/components/EditProfileModal.scss";
import { useLanguage } from "../../../core/context/LanguageContext";
import BASE_URL from "../../../config";

interface Client {
  _id?: string;
  clientId?: string;
  clientname: string;
  email: string;
  dateOfBirth?: string;
  phoneNumber?: string;
  profilePicture?: string;
  bio?: string;
  createdAt: string;
}

/** Doit rester aligné sur `BIO_MAX` dans `CarRent-back/utiles/clientProfileFields.js`. */
const BIO_MAX = 500;

/** Construit l'URL affichable d'une photo (nom de fichier stocké, ou URL Google absolue). */
const pictureUrlOf = (picture?: string | null): string => {
  if (!picture) return "";
  if (picture.startsWith("http") || picture.startsWith("blob:")) return picture;
  return `${BASE_URL}/uploads/profile-pictures/${picture}`;
};

/**
 * Date au format `YYYY-MM-DD` dans le fuseau LOCAL.
 *
 * `toISOString()` convertit en UTC : le Maroc étant à UTC+01, minuit local du 10 mai devient
 * le 9 mai à 23h00 UTC, et toute date de naissance était enregistrée avec un jour de retard.
 */
const toLocalDateString = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Normalise un numéro marocain saisi sous n'importe quelle forme vers ses 9 chiffres
 * nationaux. L'ancien formateur tronquait aveuglément à 9 caractères : « 0612345678 »
 * (format national à 10 chiffres, celui que tout le monde tape) devenait « 061234567 » —
 * un mauvais numéro, enregistré sans le moindre avertissement.
 */
const toNationalDigits = (raw: string): string => {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("212")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 9);
};

const formatPhoneForDisplay = (raw?: string | null): string => {
  const national = toNationalDigits(raw || "");
  return national ? `+212 ${national}` : "";
};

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
    clientname: "",
    bio: "",
  });
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  /**
   * Valeurs telles qu'elles existent côté serveur à l'ouverture. On ne renvoie un champ que
   * s'il a réellement changé : sinon un client connecté via Google (dont la session ne
   * contient ni téléphone ni date de naissance) écraserait ses propres données avec du vide
   * en venant simplement changer sa photo.
   */
  const [initial, setInitial] = useState({
    dateOfBirth: "",
    phoneNumber: "",
    clientname: "",
    bio: "",
  });
  const [hasStoredPicture, setHasStoredPicture] = useState(false);
    const { translations } = useLanguage();

  // Une locale incomplète ne doit pas faire planter la modale : les libellés retombent
  // sur le français.
  const m: any = translations?.Profile?.ProfileModal ?? {};
  const genericError = m.error ?? "Impossible de mettre à jour le profil";

  const getMaxDate = () => {
    const today = new Date();
    return new Date(
      today.getFullYear() - 18,
      today.getMonth(),
      today.getDate()
    );
  };

  /**
   * Amorce le formulaire, puis se resynchronise sur /me.
   *
   * La modale se remplissait à partir de la copie localStorage de la session. Cette copie est
   * écrite à la connexion et n'a jamais été rafraîchie : une connexion Google n'y met ni
   * téléphone ni date de naissance, si bien que l'utilisateur voyait des champs vides alors
   * que la base contenait ses valeurs — et croyait que la sauvegarde précédente avait échoué.
   */
  useEffect(() => {
    if (!isOpen) return;

    const seed = (source: Client | null) => {
      setFormData({
        dateOfBirth: source?.dateOfBirth ? new Date(source.dateOfBirth) : null,
        phoneNumber: formatPhoneForDisplay(source?.phoneNumber),
        clientname: source?.clientname || "",
        bio: source?.bio || "",
      });
      setInitial({
        dateOfBirth: source?.dateOfBirth
          ? toLocalDateString(new Date(source.dateOfBirth))
          : "",
        phoneNumber: toNationalDigits(source?.phoneNumber || ""),
        clientname: (source?.clientname || "").trim(),
        bio: (source?.bio || "").trim(),
      });
      setPreviewUrl(pictureUrlOf(source?.profilePicture));
      setHasStoredPicture(Boolean(source?.profilePicture));
    };

    seed(client);
    setProfilePicture(null);
    setError("");

    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem("jwt_token");
        if (!token) return;
        const response = await fetch(`${BASE_URL}/api/client/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return; // on garde l'amorce locale, la modale reste utilisable
        const fresh = await response.json();
        if (!cancelled) seed({ ...client, ...fresh } as Client);
      } catch {
        // Hors ligne ou API injoignable : l'amorce locale suffit pour éditer.
      }
    })();

    return () => {
      cancelled = true;
    };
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
    setFormData((prev) => ({
      ...prev,
      phoneNumber: formatPhoneForDisplay(e.target.value),
    }));
  };

  // PrimeReact émet `Nullable<Date>` (donc aussi `undefined`) : typer `Date | null` faisait
  // échouer la compilation TypeScript sur ce composant.
  const handleDateChange = (e: { value?: Date | null }) => {
    setFormData((prev) => ({ ...prev, dateOfBirth: e.value ?? null }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return; // dialogue annulé : on ne touche pas à l'aperçu existant
    setProfilePicture(file);
    setPreviewUrl(URL.createObjectURL(file));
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

  const MAX_PICTURE_BYTES = 10 * 1024 * 1024;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nationalPhone = toNationalDigits(formData.phoneNumber);
    if (nationalPhone && !/^[567]\d{8}$/.test(nationalPhone)) {
      setError("Numéro de téléphone invalide. Format attendu : 06 12 34 56 78.");
      return;
    }

    const nameToSend = formData.clientname.trim().replace(/\s+/g, " ");
    if (nameToSend.length < 2 || nameToSend.length > 80) {
      setError(m.nameError ?? "Le nom doit contenir entre 2 et 80 caractères.");
      return;
    }

    const bioToSend = formData.bio.trim();
    if (bioToSend.length > BIO_MAX) {
      setError(m.bioError ?? `La présentation ne peut pas dépasser ${BIO_MAX} caractères.`);
      return;
    }
    // Refusé côté serveur de toute façon : autant le dire tout de suite, sans perdre
    // la saisie de l'utilisateur dans un aller-retour réseau.
    if (profilePicture && profilePicture.size > MAX_PICTURE_BYTES) {
      setError("L'image est trop volumineuse (maximum 10 Mo).");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("jwt_token");
      const formDataToSend = new FormData();

      // On n'envoie que ce qui a changé : un champ absent est laissé intact par l'API,
      // un champ vide l'efface volontairement.
      const dobToSend = formData.dateOfBirth
        ? toLocalDateString(formData.dateOfBirth)
        : "";
      if (dobToSend !== initial.dateOfBirth) {
        formDataToSend.append("dateOfBirth", dobToSend);
      }
      if (nationalPhone !== initial.phoneNumber) {
        formDataToSend.append("phoneNumber", nationalPhone ? `+212${nationalPhone}` : "");
      }
      if (nameToSend !== initial.clientname) {
        formDataToSend.append("clientname", nameToSend);
      }
      if (bioToSend !== initial.bio) {
        formDataToSend.append("bio", bioToSend);
      }

      if (profilePicture) {
        formDataToSend.append("profilePicture", profilePicture);
      } else if (!previewUrl && hasStoredPicture) {
        formDataToSend.append("removeProfilePicture", "true");
      }

      const response = await fetch(`${BASE_URL}/api/client/auth/profile/update`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formDataToSend,
      });

      // Le serveur peut répondre en HTML (erreur non gérée, 502 d'un proxy). `.json()`
      // plantait alors sur « Unexpected token '<' », affiché tel quel à l'utilisateur.
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          payload?.message || genericError
        );
      }
      if (!payload?.client) {
        throw new Error(genericError);
      }

      onUpdate(payload.client);
      onClose();
    } catch (err: any) {
      setError(err.message || genericError);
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
          <h2>{m.title}</h2>
          <button
            onClick={onClose}
            className="edit-profile-modal__close-button"
          >
            ×
          </button>
        </div>

        {/*
          En-tête et actions sont sortis de la zone défilante : sur un téléphone le
          formulaire dépasse la hauteur de l'écran, et l'utilisateur perdait de vue le
          bouton « Enregistrer » dès qu'il faisait défiler. Seul `__body` défile.
        */}
        <form onSubmit={handleSubmit} className="edit-profile-modal__form">
          <div className="edit-profile-modal__body">
          {/* Profile Picture Upload */}
          <div className="form-group">
            <label className="form-label">{m.picture}</label>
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
                  {m.upload}
                  <small>{m.upload2}</small>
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

          {/* Nom complet */}
          <div className="form-group">
            <label className="form-label" htmlFor="profileClientName">
              {m.name ?? "Nom complet"}
            </label>
            <input
              id="profileClientName"
              type="text"
              name="clientname"
              value={formData.clientname}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, clientname: e.target.value }))
              }
              className="form-input"
              maxLength={80}
              autoComplete="name"
            />
          </div>

          {/* Date de naissance + téléphone : côte à côte dès qu'il y a la place,
              ce qui raccourcit d'autant le formulaire. */}
          <div className="edit-profile-modal__row">
            <div className="form-group">
              <label className="form-label">{m.date}</label>
              <div className="edit-profile-modal__calendar-wrapper">
                <PrimeReactProvider>
                  <Calendar
                    value={formData.dateOfBirth}
                    onChange={handleDateChange}
                    maxDate={getMaxDate()}
                    placeholder={m.date ?? "Date de naissance"}
                    showIcon={false}
                    className="custom-calendar"
                    dateFormat="dd/mm/yy"
                    yearRange="1900:2025"
                  />
                </PrimeReactProvider>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profilePhoneNumber">
                {m.phone}
              </label>
              <input
                id="profilePhoneNumber"
                type="tel"
                name="phoneNumber"
                value={formData.phoneNumber}
                onChange={handlePhoneNumberChange}
                placeholder="+212 XXXXXXXXX"
                className="form-input"
                maxLength={15}
              />
            </div>
          </div>

          {/* À propos de moi */}
          <div className="form-group form-group--last">
            <label className="form-label" htmlFor="profileBio">
              {m.bio ?? "À propos de moi"}
            </label>
            <textarea
              id="profileBio"
              name="bio"
              value={formData.bio}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, bio: e.target.value.slice(0, BIO_MAX) }))
              }
              placeholder={m.bioPlaceholder ?? "Parlez un peu de vous…"}
              className="form-input edit-profile-modal__textarea"
              rows={4}
              maxLength={BIO_MAX}
            />
            <div className="edit-profile-modal__counter">
              {formData.bio.length} / {BIO_MAX}
            </div>
          </div>
          </div>

          {/* Pied fixe : l'erreur est affichée ici, juste au-dessus des boutons —
              placée en haut du formulaire elle serait hors écran au moment précis
              où l'utilisateur clique sur « Enregistrer ». */}
          <div className="edit-profile-modal__footer">
            {error && <div className="edit-profile-modal__error">{error}</div>}

            <div className="edit-profile-modal__actions">
              <button
                type="button"
                onClick={onClose}
                className="btn btn--secondary"
                disabled={loading}
              >
                {m.cancel}
              </button>
              <button type="submit" className="btn btn--primary" disabled={loading}>
                {loading ? m.saving : m.save}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProfileModal;