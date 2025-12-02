import React, { useState } from 'react';
import { Product, ItemType, UnitOfMeasure, OrderModifier } from '../../types';
import { DB } from '../../services/db';
import { Button, Card, Input, Modal } from '../ui';
import { Truck, Plus, XCircle } from 'lucide-react';

interface InventoryTabProps {
    products: Product[];
    modifiers: OrderModifier[];
    setProducts: (products: Product[]) => void;
    setModifiers: (modifiers: OrderModifier[]) => void;
}

export const InventoryTab: React.FC<InventoryTabProps> = ({ products, modifiers, setProducts, setModifiers }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState<Partial<Product>>({});
    const [isGrnOpen, setIsGrnOpen] = useState(false);
    const [grnData, setGrnData] = useState({ supplierId: '', productId: '', qty: 0, cost: 0 });
    const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [newModifier, setNewModifier] = useState('');
    const modifierInputRef = React.useRef<HTMLInputElement>(null);

    const categories = Array.from(new Set(products.map(p => p.category)));

    const handleSave = () => {
        if (!formData.name) return;
        const newProduct: Product = {
            id: editingId || Date.now().toString(),
            name: formData.name!,
            category: formData.category || 'General',
            type: formData.type || ItemType.MENU_ITEM,
            uom: formData.uom || UnitOfMeasure.EACH,
            stockLevel: formData.stockLevel || 0,
            reorderLevel: formData.reorderLevel || 10,
            costPrice: formData.costPrice || 0,
            sellingPrice: formData.sellingPrice || 0,
            salesCount: formData.salesCount || 0,
            description: formData.description || ''
        };

        const updated = editingId
            ? products.map(p => p.id === editingId ? newProduct : p)
            : [...products, newProduct];

        DB.saveProducts(updated);
        setProducts(updated);
        setIsModalOpen(false);
        setEditingId(null);
        setFormData({});
    };

    const handleProcessGRN = () => {
        const product = products.find(p => p.id === grnData.productId);
        if (!product) return;
        const newQty = Number(grnData.qty);
        const lineCost = Number(grnData.cost);
        const totalValueOld = product.stockLevel * product.costPrice;
        const totalNewQty = product.stockLevel + newQty;
        const newAvgCost = totalNewQty > 0 ? (totalValueOld + lineCost) / totalNewQty : 0;

        const updatedProduct = { ...product, stockLevel: totalNewQty, costPrice: Number(newAvgCost.toFixed(2)) };
        const updatedList = products.map(p => p.id === product.id ? updatedProduct : p);
        DB.saveProducts(updatedList);
        setProducts(updatedList);
        setIsGrnOpen(false);
        setGrnData({ supplierId: '', productId: '', qty: 0, cost: 0 });
    };

    const handleAddModifier = React.useCallback(() => {
        if (!newModifier.trim()) return;
        const updated = [...modifiers, { id: Date.now().toString(), label: newModifier }];
        DB.saveModifiers(updated);
        setModifiers(updated);
        setNewModifier('');
        setTimeout(() => {
            modifierInputRef.current?.focus();
        }, 0);
    }, [newModifier, modifiers, setModifiers]);

    const handleDeleteModifier = React.useCallback((id: string) => {
        const updated = modifiers.filter(m => m.id !== id);
        DB.saveModifiers(updated);
        setModifiers(updated);
    }, [modifiers, setModifiers]);

    const handleModifierChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setNewModifier(e.target.value);
    }, []);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Inventory Management</h2>
                <div className="space-x-2">
                    <Button variant="secondary" icon={Truck} onClick={() => setIsGrnOpen(true)}>GRN (Receive Stock)</Button>
                    <Button icon={Plus} onClick={() => { setEditingId(null); setFormData({}); setIsModalOpen(true); }}>New Item</Button>
                </div>
            </div>
            <div className="bg-white rounded-lg shadow overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-600">
                    <thead className="bg-slate-100 text-xs uppercase text-slate-700 font-bold">
                        <tr>
                            <th className="px-6 py-3">Name</th>
                            <th className="px-6 py-3">Type</th>
                            <th className="px-6 py-3">Stock</th>
                            <th className="px-6 py-3">Cost</th>
                            <th className="px-6 py-3">Price</th>
                            <th className="px-6 py-3">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {products.map(p => (
                            <tr key={p.id} className="border-b hover:bg-slate-50">
                                <td className="px-6 py-3 font-medium text-slate-900">{p.name} <br /><span className="text-xs text-slate-400">{p.category}</span></td>
                                <td className="px-6 py-3"><span className={`px-2 py-1 rounded text-xs ${p.type === ItemType.MENU_ITEM ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>{p.type}</span></td>
                                <td className={`px-6 py-3 ${p.stockLevel <= p.reorderLevel && p.type !== ItemType.MENU_ITEM ? 'text-red-600 font-bold' : ''}`}>
                                    {p.type === ItemType.MENU_ITEM ? '-' : `${p.stockLevel} ${p.uom}`}
                                </td>
                                <td className="px-6 py-3">R {p.costPrice.toFixed(2)}</td>
                                <td className="px-6 py-3">{p.sellingPrice > 0 ? `R ${p.sellingPrice.toFixed(2)}` : '-'}</td>
                                <td className="px-6 py-3 flex gap-2">
                                    <button onClick={() => { setEditingId(p.id); setFormData(p); setIsModalOpen(true); }} className="text-indigo-600 hover:underline">Edit</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Card title="Kitchen Modifiers">
                <div className="space-y-4">
                    <p className="text-sm text-slate-500">Manage standard special request buttons (e.g. "No Onion") that appear on the POS.</p>
                    <div className="flex gap-2">
                        <input
                            ref={modifierInputRef}
                            type="text"
                            placeholder="New Modifier (e.g. Extra Spicy)"
                            className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            value={newModifier}
                            onChange={handleModifierChange}
                            onKeyPress={e => {
                                if (e.key === 'Enter') {
                                    handleAddModifier();
                                }
                            }}
                        />
                        <Button onClick={handleAddModifier} icon={Plus}>Add</Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {modifiers.map(m => (
                            <div key={m.id} className="bg-slate-100 px-3 py-1.5 rounded-full flex items-center gap-2 text-sm text-slate-700">
                                {m.label}
                                <button onClick={() => handleDeleteModifier(m.id)} className="text-slate-400 hover:text-red-500">
                                    <XCircle size={16} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </Card>

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingId ? 'Edit Item' : 'New Item'}>
                <div className="space-y-3">
                    <Input label="Item Name" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                            <select className="w-full border p-2 rounded bg-slate-50" value={formData.type || ItemType.MENU_ITEM} onChange={e => setFormData({ ...formData, type: e.target.value as ItemType })}>
                                {Object.values(ItemType).map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">UOM</label>
                            <select className="w-full border p-2 rounded bg-slate-50" value={formData.uom || UnitOfMeasure.EACH} onChange={e => setFormData({ ...formData, uom: e.target.value as UnitOfMeasure })}>
                                {Object.values(UnitOfMeasure).map(u => <option key={u} value={u}>{u}</option>)}
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                            <select
                                className="w-full border border-slate-300 px-3 py-2 rounded bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                value={isAddingNewCategory ? '__ADD_NEW__' : (formData.category || '')}
                                onChange={e => {
                                    if (e.target.value === '__ADD_NEW__') {
                                        setIsAddingNewCategory(true);
                                        setNewCategoryName('');
                                        setFormData({ ...formData, category: '' });
                                    } else {
                                        setIsAddingNewCategory(false);
                                        setFormData({ ...formData, category: e.target.value });
                                    }
                                }}
                            >
                                <option value="">Select Category</option>
                                {categories.map(c => <option key={c} value={c}>{c}</option>)}
                                <option value="__ADD_NEW__">+ Add New Category</option>
                            </select>
                            {isAddingNewCategory && (
                                <input
                                    type="text"
                                    className="w-full border border-slate-300 px-3 py-2 rounded bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 mt-2"
                                    placeholder="Enter new category name..."
                                    value={newCategoryName}
                                    onChange={e => {
                                        setNewCategoryName(e.target.value);
                                        setFormData({ ...formData, category: e.target.value });
                                    }}
                                />
                            )}
                        </div>
                        {(formData.type || ItemType.MENU_ITEM) !== ItemType.MENU_ITEM && (
                            <>
                                <Input label="Current Stock" type="number" value={formData.stockLevel || 0} onChange={e => setFormData({ ...formData, stockLevel: Number(e.target.value) })} />
                                <Input label="Reorder Level" type="number" value={formData.reorderLevel || 0} onChange={e => setFormData({ ...formData, reorderLevel: Number(e.target.value) })} />
                            </>
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Input label="Cost Price" type="number" value={formData.costPrice || 0} onChange={e => setFormData({ ...formData, costPrice: Number(e.target.value) })} />
                        <Input label="Selling Price (Incl. VAT)" type="number" value={formData.sellingPrice || 0} onChange={e => setFormData({ ...formData, sellingPrice: Number(e.target.value) })} />
                    </div>
                    <div className="border-t pt-3">
                        <div className="flex justify-between items-end">
                            <div className="w-full mr-2">
                                <Input label="Description" value={formData.description || ''} onChange={e => setFormData({ ...formData, description: e.target.value })} />
                            </div>

                        </div>
                    </div>
                    <div className="pt-4 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave}>Save</Button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={isGrnOpen} onClose={() => setIsGrnOpen(false)} title="Receive Stock (GRN)">
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Supplier</label>
                        <select className="w-full border p-2 rounded bg-slate-50" value={grnData.supplierId} onChange={e => setGrnData({ ...grnData, supplierId: e.target.value })}>
                            <option value="">Select Supplier</option>
                            {/* Assuming suppliers are passed in or fetched */}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Item</label>
                        <select className="w-full border p-2 rounded bg-slate-50" value={grnData.productId} onChange={e => setGrnData({ ...grnData, productId: e.target.value })}>
                            <option value="">Select Item</option>
                            {products.filter(p => p.type !== ItemType.MENU_ITEM).map(p => <option key={p.id} value={p.id}>{p.name} (Curr: {p.stockLevel})</option>)}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Qty Received" type="number" value={grnData.qty} onChange={e => setGrnData({ ...grnData, qty: Number(e.target.value) })} />
                        <Input label="Total Line Cost" type="number" value={grnData.cost} onChange={e => setGrnData({ ...grnData, cost: Number(e.target.value) })} />
                    </div>
                    <Button className="w-full" onClick={handleProcessGRN} disabled={!grnData.productId || grnData.qty <= 0}>Confirm Receipt</Button>
                </div>
            </Modal>
        </div>
    );
}
