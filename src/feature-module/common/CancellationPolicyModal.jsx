import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Modal, Button, Spinner, Accordion } from "react-bootstrap";
import axios from "axios";
import BASE_URL from "../../config";

export default function CancellationPolicyModal({ show, onHide }) {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!show) return;
    (async () => {
      try {
        const { data } = await axios.get(
          `${BASE_URL}/api/cancellation-policies`
        );
        setPolicies(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [show]);

  return (
    <Modal
      show={show}
      onHide={onHide}
      centered
      dialogClassName="rounded-modal"
    >
      <Modal.Header closeButton>
        <Modal.Title>Cancellation Policies</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {loading ? (
          <div className="d-flex justify-content-center py-4">
            <Spinner animation="border" />
          </div>
        ) : (
          <Accordion>
            {policies.map((p, idx) => (
              <Accordion.Item eventKey={idx.toString()} key={p._id}>
                <Accordion.Header>{p.name}</Accordion.Header>
                <Accordion.Body>
                  {p.description && <p>{p.description}</p>}
                  <ul className="mb-0 ps-3">
                    {p.rules
                      .sort((a, b) => b.cutoffHours - a.cutoffHours)
                      .map((r, i) => (
                        <li key={i}>
                          ≥ {r.cutoffHours} h → {r.refundPercentage}% refund
                          {r.feeFixed ? ` (− ${r.feeFixed} dhs fee)` : ""}
                        </li>
                      ))}
                  </ul>
                </Accordion.Body>
              </Accordion.Item>
            ))}
          </Accordion>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

CancellationPolicyModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onHide: PropTypes.func.isRequired,
};
