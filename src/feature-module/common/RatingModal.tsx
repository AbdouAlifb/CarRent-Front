import React, { useState, useEffect } from "react";
import { Modal } from "react-bootstrap";
import axiosInstance from "../../core/services/axiosInstance";
import { toast } from "react-toastify";
import { useLanguage } from "../../core/context/LanguageContext";
import "../../style/scss/components/rating-modal.scss";

interface RatingModalProps {
  show: boolean;
  onHide: () => void;
  reservation: {
    _id: string;
    car: {
      _id: string;
      name?: string;
      brand?: string;
      subBrand?: string;
      images?: string[];
    };
    startDate: string;
    returnDate: string;
  };
  onRatingSubmitted?: () => void;
}

type RatingKey =
  | "service"
  | "carCondition"
  | "valueForMoney"
  | "carPerformance"
  | "cleanliness";

const RatingModal: React.FC<RatingModalProps> = ({
  show,
  onHide,
  reservation,
  onRatingSubmitted,
}) => {
  const { translations } = useLanguage();
  const [ratings, setRatings] = useState<Record<RatingKey, number>>({
    service: 0,
    carCondition: 0,
    valueForMoney: 0,
    carPerformance: 0,
    cleanliness: 0,
  });
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<RatingKey, boolean>>({
    service: false,
    carCondition: false,
    valueForMoney: false,
    carPerformance: false,
    cleanliness: false,
  });
  const [commentError, setCommentError] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  // Reset form when modal closes
  useEffect(() => {
    if (!show) {
      setRatings({
        service: 0,
        carCondition: 0,
        valueForMoney: 0,
        carPerformance: 0,
        cleanliness: 0,
      });
      setComment("");
    }
  }, [show]);

  const handleRatingChange = (key: RatingKey, value: number) => {
    setRatings((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: false }));
  };

  const formatDate = (date: string): string => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handleSubmit = async () => {
    const newErrors: Record<RatingKey, boolean> = {
      service: ratings.service === 0,
      carCondition: ratings.carCondition === 0,
      valueForMoney: ratings.valueForMoney === 0,
      carPerformance: ratings.carPerformance === 0,
      cleanliness: ratings.cleanliness === 0,
    };

    const hasCommentError = !comment.trim();

    setErrors(newErrors);
    setCommentError(hasCommentError);

    // Check for errors
    if (Object.values(newErrors).some((error) => error) || hasCommentError) {
      return;
    }

    setIsSubmitting(true);

    try {
      await axiosInstance.post(`/api/cars/${reservation.car._id}/ratings`, {
        ...ratings,
        comment: comment.trim(),
      });

      setShowSuccessPopup(true);

      // Auto-close
      setTimeout(() => {
        setShowSuccessPopup(false);
        onRatingSubmitted?.();
        onHide();
      }, 2000);
    } catch (error: any) {
      console.error("Error submitting rating:", error);
      const message =
        error.response?.data?.message ||
        translations.ratingModal?.error ||
        "Failed to submit rating";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  //   const carName = reservation.car.name || `${reservation.car.brand || ''} ${reservation.car.subBrand || ''}`.trim();

  const ratingCategories: Array<{ key: RatingKey; label: string }> = [
    {
      key: "service",
      label: translations.ratingModal?.categories?.service || "Service",
    },
    {
      key: "carCondition",
      label: translations.ratingModal?.categories?.condition || "Car Condition",
    },
    {
      key: "valueForMoney",
      label: translations.ratingModal?.categories?.value || "Value for Money",
    },
    {
      key: "carPerformance",
      label: translations.ratingModal?.categories?.performance || "Performance",
    },
    {
      key: "cleanliness",
      label: translations.ratingModal?.categories?.cleanliness || "Cleanliness",
    },
  ];

  return (
    <Modal
      show={show}
      onHide={onHide}
      centered
      size="lg"
      className="rating-modal"
      backdrop="static"
    >
      <Modal.Header closeButton>
        <Modal.Title>
          {translations.ratingModal?.title || "Rate Your Experience"}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <div className="rating-modal-content">
          {/* Car Info */}
          <div className="car-info-section">
            {/* <p className="car-name">{carName}</p> */}
            <p className="car-name">
              {translations.ratingModal?.prompt ||
                "How was your rental experience?"}
            </p>
            <p className="prompt-text">
              {formatDate(reservation.startDate)} -{" "}
              {formatDate(reservation.returnDate)}
            </p>
          </div>

          {/* Rating Categories */}
          <div className="rating-categories">
            {ratingCategories.map(({ key, label }) => (
              <div key={key} className="rating-category">
                <label className="category-label">{label}</label>
                <div className={`star-rating ${errors[key] ? "error" : ""}`}>
                  {[5, 4, 3, 2, 1].map((value) => (
                    <React.Fragment key={`${key}-${value}`}>
                      <input
                        type="radio"
                        id={`${key}-${value}`}
                        name={key}
                        value={value}
                        checked={ratings[key] === value}
                        onChange={() => handleRatingChange(key, value)}
                        disabled={isSubmitting}
                      />
                      <label htmlFor={`${key}-${value}`}>
                        <i
                          className={
                            ratings[key] >= value
                              ? "fas fa-star"
                              : "far fa-star"
                          }
                        />
                      </label>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Comment */}
          <div className="comment-section">
            <label className="comment-label">
              {translations.ratingModal?.commentLabel || "Your Comment"}
            </label>
            <textarea
              className={`comment-textarea ${commentError ? "error" : ""}`}
              rows={4}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setCommentError(false);
              }}
              placeholder={
                translations.ratingModal?.commentPlaceholder ||
                "Share your experience..."
              }
              disabled={isSubmitting}
              maxLength={500}
            />
            <span className="char-count">{comment.length}/500</span>
          </div>
        </div>
      </Modal.Body>

      <Modal.Footer>
        <button
          className="btn btn-outline-secondary"
          onClick={onHide}
          disabled={isSubmitting}
        >
          {translations.ratingModal?.skip || "Skip for Now"}
        </button>
        <button
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting
            ? translations.ratingModal?.submitting || "Submitting..."
            : translations.ratingModal?.submit || "Submit Rating"}
        </button>
      </Modal.Footer>
      {showSuccessPopup && (
        <div className="success-popup-overlay">
          <div className="success-popup">
            <div className="success-icon">✓</div>
            <p className="success-message">
              {translations.ratingModal?.successPopup ||
                "Thank you! Rating submitted successfully."}
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default RatingModal;
