import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { XCircle, AlertTriangle } from 'lucide-react';

interface ConfirmationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({ isOpen, onClose, onConfirm, title, message }) => {
    if (!isOpen) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title}>
            <div className="flex items-center mb-4">
                <AlertTriangle className="text-red-500 mr-4" size={24} />
                <p className="text-slate-600">{message}</p>
            </div>
            <div className="flex justify-end gap-2 mt-6">
                <Button variant="secondary" onClick={onClose}>
                    Cancel
                </Button>
                <Button variant="danger" onClick={onConfirm}>
                    Confirm
                </Button>
            </div>
        </Modal>
    );
};
