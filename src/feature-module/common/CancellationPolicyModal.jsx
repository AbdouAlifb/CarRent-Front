import React, { useEffect, useState, useMemo } from "react";
import PropTypes from "prop-types";
import { Modal, Button, Spinner } from "react-bootstrap";
import axios from "axios";
import BASE_URL from "../../config";

export default function CancellationPolicyModal({ show, onHide }) {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!show) return;
    setLoading(true);
    (async () => {
      try {
        const { data } = await axios.get(`${BASE_URL}/api/cancellation-policies`);
        setPolicies(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error(err);
        setPolicies([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [show]);

  const sortedPolicies = useMemo(() => {
    return policies.map((p) => ({
      ...p,
      rules: Array.isArray(p.rules)
        ? [...p.rules].sort((a, b) => b.cutoffHours - a.cutoffHours)
        : [],
    }));
  }, [policies]);

  // FR helpers
  const hoursLabel = (h) => `${h} ${Number(h) === 1 ? "heure" : "heures"}`;
  const refundPhrase = (pct) =>
    Number(pct) === 100
      ? "un remboursement intégral"
      : Number(pct) === 0
      ? "aucun remboursement"
      : `un remboursement de ${pct} %`;
  const feePhrase = (fee) => (fee ? ` (− ${fee} dhs de frais)` : "");

  const explainRule = (r) =>
    `Annulez au moins ${hoursLabel(r.cutoffHours)} avant l’heure de prise en charge : ${refundPhrase(
      r.refundPercentage
    )}${feePhrase(r.feeFixed)}.`;

  return (
    <Modal show={show} onHide={onHide} centered dialogClassName="rounded-modal">
      <Modal.Header closeButton>
        <Modal.Title>Politiques d’annulation</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {loading ? (
          <div className="d-flex justify-content-center py-4">
            <Spinner animation="border" />
          </div>
        ) : sortedPolicies.length ? (
          <>
            <p className="muted-intro">
              Le montant remboursé dépend du délai entre votre annulation et l’heure de prise en charge.
              Voici les règles appliquées à cette annonce.
            </p>

            <div className="policy-stack">
              {sortedPolicies.map((p) => (
                <section key={p._id} className="policy-card">
                  {/* <h5 className="policy-title">{p.name}</h5>/ */}
                  {/* {p.description ? <p className="policy-desc">{p.descriptizon}</p> : null} */}

                  <ul className="rule-list">
                    {p.rules.map((r, i) => (
                      <li key={i} className="rule-line">
                        {explainRule(r)}
                      </li>
                    ))}
                  </ul>

                  <div className="tiny-note">
                    * Les remboursements excluent généralement les frais de service/de traitement et les options.
                  </div>
                </section>
              ))}
            </div>

            <style>{`
              .muted-intro { color:#555; margin-bottom:12px; }
              .policy-stack { display:flex; flex-direction:column; gap:14px; }
              .policy-card { border:1px solid #eef2f4; border-radius:10px; padding:12px 14px; background:#fff; }
              .policy-title { margin:0 0 4px; font-weight:700; color:#111; }
              .policy-desc { margin:0 0 8px; color:#444; }
              .rule-list { margin:0; padding-left:18px; }
              .rule-line { margin:6px 0; color:#111; }
              .tiny-note { margin-top:8px; color:#6b7280; font-size:12px; }
            `}</style>
          </>
        ) : (
          <p className="mb-0">Aucune politique d’annulation disponible.</p>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          Fermer
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

CancellationPolicyModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onHide: PropTypes.func.isRequired,
};
