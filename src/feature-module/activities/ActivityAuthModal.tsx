import React from 'react';
import { Modal } from 'react-bootstrap';
import AuthGate from '../listings/AuthGate';

type Props = {
  show: boolean;
  onHide: () => void;
  /** Called once the user is authenticated — resume the gated action (favorite / reservation). */
  onSuccess: () => void;
};

/**
 * Account-required auth modal for the activities vertical. Reuses the same
 * AuthGate (Google + e-mail) as the car listing details, but with NO
 * "continue as guest" option — every activity favorite / reservation requires
 * an account. Closing the modal (X, backdrop, Esc) simply cancels the action.
 */
const ActivityAuthModal: React.FC<Props> = ({ show, onHide, onSuccess }) => (
  <Modal show={show} onHide={onHide} centered keyboard>
    <Modal.Header closeButton style={{ border: 'none', paddingBottom: 0 }} />
    <AuthGate onSuccess={onSuccess} allowGuest={false} />
  </Modal>
);

export default ActivityAuthModal;
