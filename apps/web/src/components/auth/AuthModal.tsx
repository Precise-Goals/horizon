import React from 'react';
import { Modal } from '../common/Modal';
import { SignInForm } from './SignInForm';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Sign in to Horizon">
    <SignInForm onDone={onClose} />
  </Modal>
);
