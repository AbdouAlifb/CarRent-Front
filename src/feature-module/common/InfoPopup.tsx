import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
type InfoPopupProps = {
  show: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;    // or pass children for custom content
  imageSrc?: string;
  ctaLabel?: string;
  onCta?: () => void;
  secondaryCtaLabel?: string;
  onSecondaryCta?: () => void;
};

const InfoPopup: React.FC<InfoPopupProps> = ({
  show,
  onClose,
  title,
  description,
  imageSrc,
  ctaLabel = "OK",
  onCta,
  secondaryCtaLabel,
  onSecondaryCta,
  children,
}) => {
  const [hover, setHover] = useState(false);
  const [hover2, setHover2] = useState(false);

  const baseBtn = {
    padding: "10px 18px",
    borderRadius: "12px",
    fontWeight: 700,
    border: "1px solid #000",
    cursor: "pointer",
    transition: "all .15s ease",
  } as React.CSSProperties;

  const primaryStyle: React.CSSProperties = {
    ...baseBtn,
    background: hover ? "#fff" : "#000",
    color: hover ? "#000" : "#fff",
  };
  const secondaryStyle: React.CSSProperties = {
    ...baseBtn,
    background: hover2 ? "#000" : "#fff",
    color: hover2 ? "#fff" : "#000",
    marginLeft: 8,
  };

  return (
    <Modal show={show} onHide={onClose} centered backdrop="static" keyboard>
      <div style={{ position: "relative", padding: 0 }}>
        {/* close */}
        <button
          aria-label="Close"
          onClick={onClose}
          style={{
            position: "absolute",
            right: 12,
            top: 10,
            border: "none",
            background: "transparent",
            fontSize: 22,
            lineHeight: 1,
            cursor: "pointer",
            zIndex: 2,
          }}
        >
          ×
        </button>

        <div style={{ padding: "26px 22px 22px" }}>
          {/* image (optional) */}
          {imageSrc && (
            <div style={{ textAlign: "center", marginBottom: 12 }}>
                 <ImageWithBasePath
                           src={imageSrc}
                            width={80}
                            height={80}
                            style={{ objectFit: "contain" }}
                          />
              {/* <img
                src={imageSrc}
                alt=""
                style={{ width: 80, height: 80, objectFit: "contain" }}
              /> */}
            </div>
          )}

          {/* title */}
          <h3
            style={{
              textAlign: "center",
              margin: 0,
              marginBottom: 8,
              fontSize: 22,
              fontWeight: 700,
              color: "#111827",
            }}
          >
            {title}
          </h3>

          {/* body */}
          <div
            style={{
              textAlign: "center",
              color: "#334155",
              fontSize: 15,
              lineHeight: 1.5,
              margin: "0 6px 16px",
            }}
          >
            {description || children}
          </div>

          {/* actions */}
          <div style={{ display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onMouseEnter={() => setHover(true)}
              onMouseLeave={() => setHover(false)}
              onClick={onCta || onClose}
              style={primaryStyle}
            >
              {ctaLabel}
            </button>

            {secondaryCtaLabel && (
              <button
                type="button"
                onMouseEnter={() => setHover2(true)}
                onMouseLeave={() => setHover2(false)}
                onClick={onSecondaryCta}
                style={secondaryStyle}
              >
                {secondaryCtaLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default InfoPopup;
