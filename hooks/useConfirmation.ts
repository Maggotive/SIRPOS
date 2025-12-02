import { useState } from 'react';

type ConfirmationOptions = {
    title: string;
    message: string;
    onConfirm: () => void;
};

export const useConfirmation = () => {
    const [options, setOptions] = useState<ConfirmationOptions | null>(null);

    const confirm = (options: ConfirmationOptions) => {
        setOptions(options);
    };

    const handleClose = () => {
        setOptions(null);
    };

    const handleConfirm = () => {
        if (options) {
            options.onConfirm();
            setOptions(null);
        }
    };

    return {
        confirm,
        handleClose,
        handleConfirm,
        isOpen: options !== null,
        title: options?.title || '',
        message: options?.message || '',
    };
};
