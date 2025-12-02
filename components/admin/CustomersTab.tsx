import React, { useState } from 'react';
import { Customer } from '../../types';
import { Button, Modal } from '../ui';
import { MessageCircle, Send } from 'lucide-react';

interface CustomersTabProps {
    customers: Customer[];
}

export const CustomersTab: React.FC<CustomersTabProps> = ({ customers }) => {
    const [isBulkMsgOpen, setIsBulkMsgOpen] = useState(false);
    const [bulkMsgText, setBulkMsgText] = useState('');
    const [sentStatus, setSentStatus] = useState<Record<string, boolean>>({});

    const handleIndividualMessage = (phone: string) => {
        const cleanPhone = phone.replace(/[^0-9]/g, '');
        window.open(`https://wa.me/${cleanPhone}`, '_blank');
    };

    const handleBulkSend = (phone: string) => {
        const cleanPhone = phone.replace(/[^0-9]/g, '');
        const encodedText = encodeURIComponent(bulkMsgText);
        window.open(`https://wa.me/${cleanPhone}?text=${encodedText}`, '_blank');
        setSentStatus(prev => ({ ...prev, [phone]: true }));
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Customer Database</h2>
                <Button icon={MessageCircle} onClick={() => setIsBulkMsgOpen(true)}>Bulk Message</Button>
            </div>
            <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-100 font-bold text-slate-700">
                        <tr><th className="p-3">Phone</th><th className="p-3">Name</th><th className="p-3">Action</th></tr>
                    </thead>
                    <tbody>
                        {customers.length === 0 && <tr><td colSpan={3} className="p-4 text-center text-slate-500">No customers yet. Add numbers at POS when sharing receipts.</td></tr>}
                        {customers.map(c => (
                            <tr key={c.id} className="border-b">
                                <td className="p-3 font-medium">{c.phone}</td>
                                <td className="p-3">{c.name}</td>
                                <td className="p-3">
                                    <Button size="sm" variant="secondary" icon={MessageCircle} onClick={() => handleIndividualMessage(c.phone)}>Message</Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={isBulkMsgOpen} onClose={() => setIsBulkMsgOpen(false)} title="Bulk WhatsApp Messaging">
                <div className="space-y-4">
                    <div className="bg-blue-50 p-3 rounded text-sm text-blue-800">
                        <strong>Note:</strong> WhatsApp requires manual confirmation for each message to prevent spam.
                        Type your message below, then click "Send" for each customer to open their chat.
                    </div>

                    <textarea
                        className="w-full border p-3 rounded-lg h-32 focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="Type your message here..."
                        value={bulkMsgText}
                        onChange={e => setBulkMsgText(e.target.value)}
                    />

                    <div className="max-h-60 overflow-y-auto border rounded-lg divide-y">
                        {customers.map(c => (
                            <div key={c.id} className="p-3 flex justify-between items-center hover:bg-slate-50">
                                <div>
                                    <div className="font-bold text-sm">{c.name}</div>
                                    <div className="text-xs text-slate-500">{c.phone}</div>
                                </div>
                                <Button
                                    size="sm"
                                    variant={sentStatus[c.phone] ? "secondary" : "primary"}
                                    icon={sentStatus[c.phone] ? undefined : Send}
                                    onClick={() => handleBulkSend(c.phone)}
                                    disabled={!bulkMsgText.trim()}
                                >
                                    {sentStatus[c.phone] ? 'Sent' : 'Send'}
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            </Modal>
        </div>
    );
};
