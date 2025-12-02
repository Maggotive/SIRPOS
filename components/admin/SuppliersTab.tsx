import React, { useState } from 'react';
import { Supplier } from '../../types';
import { DB } from '../../services/db';
import { Button, Input, Modal } from '../ui';
import { Plus } from 'lucide-react';

interface SuppliersTabProps {
    suppliers: Supplier[];
    setSuppliers: (suppliers: Supplier[]) => void;
}

export const SuppliersTab: React.FC<SuppliersTabProps> = ({ suppliers, setSuppliers }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState<Partial<Supplier>>({});

    const handleSave = () => {
        if (!formData.name) return;
        const newSup: Supplier = {
            id: formData.id || Date.now().toString(),
            name: formData.name,
            contactPerson: formData.contactPerson || '',
            contactNumber: formData.contactNumber || '',
            email: formData.email || ''
        };
        const updated = formData.id ? suppliers.map(s => s.id === formData.id ? newSup : s) : [...suppliers, newSup];
        DB.saveSuppliers(updated);
        setSuppliers(updated);
        setIsModalOpen(false);
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between">
                <h2 className="text-xl font-bold">Suppliers</h2>
                <Button icon={Plus} onClick={() => { setFormData({}); setIsModalOpen(true); }}>Add Supplier</Button>
            </div>
            <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-100 font-bold text-slate-700">
                        <tr><th className="p-3">Name</th><th className="p-3">Contact</th><th className="p-3">Email</th><th className="p-3">Action</th></tr>
                    </thead>
                    <tbody>
                        {suppliers.map(s => (
                            <tr key={s.id} className="border-b">
                                <td className="p-3 font-medium">{s.name}</td>
                                <td className="p-3">{s.contactPerson} ({s.contactNumber})</td>
                                <td className="p-3">{s.email}</td>
                                <td className="p-3"><button onClick={() => { setFormData(s); setIsModalOpen(true); }} className="text-indigo-600 hover:underline">Edit</button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Supplier Details">
                <div className="space-y-4">
                    <Input label="Company Name" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                    <Input label="Contact Person" value={formData.contactPerson || ''} onChange={e => setFormData({ ...formData, contactPerson: e.target.value })} />
                    <Input label="Phone Number" value={formData.contactNumber || ''} onChange={e => setFormData({ ...formData, contactNumber: e.target.value })} />
                    <Input label="Email" value={formData.email || ''} onChange={e => setFormData({ ...formData, email: e.target.value })} />
                    <Button className="w-full" onClick={handleSave}>Save Supplier</Button>
                </div>
            </Modal>
        </div>
    );
};
