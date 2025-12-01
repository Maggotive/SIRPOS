import React, { useState, useEffect } from 'react';
import { DB } from '../services/db';
import { User, Product, Supplier, StoreSettings, ItemType, UnitOfMeasure, Transaction, UserRole, CashUpReport, Customer, OrderModifier } from '../types';
import { Button, Card, Input, Modal } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import {
    LayoutDashboard, Users, Package, Truck, Settings, LogOut,
    Plus, Trash2, Edit, Save, RefreshCw, ShoppingCart,
    FileText, ClipboardCheck, History, Undo2, Download, Upload, Image as ImageIcon, XCircle, MessageCircle, Send
} from 'lucide-react';

export const AdminView: React.FC<{ onLogout: () => void, onSwitchToPos: () => void }> = ({ onLogout, onSwitchToPos }) => {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [products, setProducts] = useState<Product[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [settings, setSettings] = useState<StoreSettings>(DB.getSettings());
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [cashUps, setCashUps] = useState<CashUpReport[]>([]);
    const [modifiers, setModifiers] = useState<OrderModifier[]>([]);
    const [newModifier, setNewModifier] = useState('');
    const modifierInputRef = React.useRef<HTMLInputElement>(null);

    useEffect(() => {
        refreshData();
    }, []);

    const refreshData = () => {
        setProducts(DB.getProducts());
        setSuppliers(DB.getSuppliers());
        setUsers(DB.getUsers());
        setCustomers(DB.getCustomers());
        setSettings(DB.getSettings());
        setTransactions(DB.getTransactions());
        setCashUps(DB.getCashUps());
        setModifiers(DB.getModifiers());
    };



    const handleAddModifier = React.useCallback(() => {
        if (!newModifier.trim()) return;
        const updated = [...modifiers, { id: Date.now().toString(), label: newModifier }];
        DB.saveModifiers(updated);
        setModifiers(updated);
        setNewModifier('');
        // Refocus the input after state update
        setTimeout(() => {
            modifierInputRef.current?.focus();
        }, 0);
    }, [newModifier, modifiers]);

    const handleDeleteModifier = React.useCallback((id: string) => {
        const updated = modifiers.filter(m => m.id !== id);
        DB.saveModifiers(updated);
        setModifiers(updated);
    }, [modifiers]);

    // --- Tab Components ---

    const DashboardTab = () => {
        const validTx = transactions.filter(t => !t.isRefund);
        const totalSales = validTx.reduce((sum, t) => sum + t.total, 0);
        const totalOrders = validTx.length;
        const lowStockCount = products.filter(p => p.stockLevel <= p.reorderLevel).length;

        const chartData = validTx.slice(-10).map((t, i) => ({
            name: `Ord ${t.id.slice(-4)}`,
            amount: t.total
        }));

        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-l-4 border-l-indigo-500">
                        <p className="text-slate-500 text-sm font-medium">Total Revenue</p>
                        <h3 className="text-3xl font-bold text-slate-800">R {totalSales.toFixed(2)}</h3>
                    </Card>
                    <Card className="border-l-4 border-l-emerald-500">
                        <p className="text-slate-500 text-sm font-medium">Total Orders</p>
                        <h3 className="text-3xl font-bold text-slate-800">{totalOrders}</h3>
                    </Card>
                    <Card className="border-l-4 border-l-red-500">
                        <p className="text-slate-500 text-sm font-medium">Low Stock Alerts</p>
                        <h3 className="text-3xl font-bold text-red-600">{lowStockCount}</h3>
                    </Card>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card title="Recent Sales Trend" className="h-80">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="name" hide />
                                <YAxis />
                                <Tooltip />
                                <Line type="monotone" dataKey="amount" stroke="#6366f1" strokeWidth={2} />
                            </LineChart>
                        </ResponsiveContainer>
                    </Card>

                </div>
            </div>
        );
    };

    const InventoryTab = () => {
        const [isModalOpen, setIsModalOpen] = useState(false);
        const [editingId, setEditingId] = useState<string | null>(null);
        const [formData, setFormData] = useState<Partial<Product>>({});
        const [generatingDesc, setGeneratingDesc] = useState(false);
        const [isGrnOpen, setIsGrnOpen] = useState(false);
        const [grnData, setGrnData] = useState({ supplierId: '', productId: '', qty: 0, cost: 0 });
        const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
        const [newCategoryName, setNewCategoryName] = useState('');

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

                {/* Kitchen Modifiers Section */}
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
                                onChange={e => setNewModifier(e.target.value)}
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

                {/* Product Modal */}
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

                {/* GRN Modal */}
                <Modal isOpen={isGrnOpen} onClose={() => setIsGrnOpen(false)} title="Receive Stock (GRN)">
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Supplier</label>
                            <select className="w-full border p-2 rounded bg-slate-50" value={grnData.supplierId} onChange={e => setGrnData({ ...grnData, supplierId: e.target.value })}>
                                <option value="">Select Supplier</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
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
    };

    const UsersTab = () => {
        const [isModalOpen, setIsModalOpen] = useState(false);
        const [formData, setFormData] = useState<Partial<User>>({});

        const handleSave = () => {
            if (!formData.username || !formData.passwordHash) return;
            const newUser: User = {
                id: formData.id || Date.now().toString(),
                username: formData.username,
                passwordHash: formData.passwordHash,
                role: formData.role || UserRole.POS
            };
            const updated = formData.id ? users.map(u => u.id === formData.id ? newUser : u) : [...users, newUser];
            DB.saveUsers(updated);
            setUsers(updated);
            setIsModalOpen(false);
        };

        const handleDelete = (id: string) => {
            if (confirm('Delete User?')) {
                const updated = users.filter(u => u.id !== id);
                DB.saveUsers(updated);
                setUsers(updated);
            }
        };

        return (
            <div className="space-y-4">
                <div className="flex justify-between">
                    <h2 className="text-xl font-bold">User Management</h2>
                    <Button icon={Plus} onClick={() => { setFormData({}); setIsModalOpen(true); }}>Add User</Button>
                </div>
                <div className="bg-white rounded-lg shadow">
                    {users.map(u => (
                        <div key={u.id} className="flex justify-between items-center p-4 border-b last:border-0">
                            <div>
                                <div className="font-bold">{u.username}</div>
                                <div className="text-xs text-slate-500">{u.role}</div>
                            </div>
                            <div className="flex gap-2">
                                <Button size="sm" variant="secondary" onClick={() => { setFormData(u); setIsModalOpen(true); }}>Edit</Button>
                                {u.username !== 'admin' && <Button size="sm" variant="danger" onClick={() => handleDelete(u.id)}>Delete</Button>}
                            </div>
                        </div>
                    ))}
                </div>
                <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="User Details">
                    <div className="space-y-4">
                        <Input label="Username" value={formData.username || ''} onChange={e => setFormData({ ...formData, username: e.target.value })} />
                        <Input label="Password" type="password" value={formData.passwordHash || ''} onChange={e => setFormData({ ...formData, passwordHash: e.target.value })} />
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
                            <select className="w-full border p-2 rounded bg-slate-50" value={formData.role || UserRole.POS} onChange={e => setFormData({ ...formData, role: e.target.value as UserRole })}>
                                <option value={UserRole.POS}>POS</option>
                                <option value={UserRole.ADMIN}>Admin</option>
                            </select>
                        </div>
                        <Button className="w-full" onClick={handleSave}>Save User</Button>
                    </div>
                </Modal>
            </div>
        );
    };

    const SuppliersTab = () => {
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

    const CustomersTab = () => {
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

                {/* Bulk Message Modal */}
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
        )
    }

    const ReportsTab = () => {
        const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
        const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
        const [reportMode, setReportMode] = useState<'SALES' | 'CASHUP'>('SALES');

        // Cash Up State
        const [cashCount, setCashCount] = useState(0);
        const [cardCount, setCardCount] = useState(0);

        // Filter Transactions
        const filteredTx = transactions.filter(t => {
            const d = t.date.split('T')[0];
            return d >= startDate && d <= endDate && !t.isRefund;
        });

        const allFilteredTx = transactions.filter(t => { // Include refunds for history list
            const d = t.date.split('T')[0];
            return d >= startDate && d <= endDate;
        });

        const calculateExpected = () => {
            let expCash = 0;
            let expCard = 0;
            filteredTx.forEach(t => {
                if (t.paymentMethod === 'CASH') expCash += t.total;
                else if (t.paymentMethod === 'CARD') expCard += t.total;
                else if (t.paymentMethod === 'SPLIT' && t.splitDetails) {
                    expCash += t.splitDetails.cash;
                    expCard += t.splitDetails.card;
                }
            });
            return { expCash, expCard };
        };

        const { expCash, expCard } = calculateExpected();

        const handleSaveCashUp = () => {
            const report: CashUpReport = {
                id: Date.now().toString(),
                date: new Date().toISOString(),
                timestamp: new Date().toISOString(),
                expectedCash: expCash,
                expectedCard: expCard,
                countedCash: cashCount,
                countedCard: cardCount,
                varianceCash: cashCount - expCash,
                varianceCard: cardCount - expCard,
                notes: `Period: ${startDate} to ${endDate}`
            };
            DB.saveCashUp(report);
            setCashUps(DB.getCashUps());
            alert("Cash Up Saved!");
            setCashCount(0);
            setCardCount(0);
        };

        const handleVoid = (tx: Transaction) => {
            if (!confirm(`Refund Transaction ${tx.id}? This will reverse stock and sales.`)) return;

            const refundTx: Transaction = {
                ...tx,
                id: `REF-${tx.id}`,
                date: new Date().toISOString(),
                isRefund: true,
                originalTransactionId: tx.id,
                // Negate values
                total: -tx.total,
                subtotal: -tx.subtotal,
                vat: -tx.vat,
                items: tx.items.map(i => ({ ...i, qty: -i.qty })),
                splitDetails: tx.splitDetails ? { cash: -tx.splitDetails.cash, card: -tx.splitDetails.card } : undefined
            };

            DB.addTransaction(refundTx);
            refreshData();
            alert("Refund Processed");
        };

        return (
            <div className="space-y-6">
                <div className="flex flex-wrap gap-4 items-end bg-white p-4 rounded-lg shadow">
                    <Input label="Start Date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                    <Input label="End Date" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                    <div className="flex gap-2 mb-3">
                        <Button variant={reportMode === 'SALES' ? 'primary' : 'outline'} onClick={() => setReportMode('SALES')} icon={FileText}>Sales Report</Button>
                        <Button variant={reportMode === 'CASHUP' ? 'primary' : 'outline'} onClick={() => setReportMode('CASHUP')} icon={ClipboardCheck}>Cash Up</Button>
                    </div>
                </div>

                {reportMode === 'SALES' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <Card title="Period Revenue" className="text-center"><div className="text-2xl font-bold text-indigo-600">R {(expCash + expCard).toFixed(2)}</div></Card>
                            <Card title="Cash Sales" className="text-center"><div className="text-2xl font-bold text-green-600">R {expCash.toFixed(2)}</div></Card>
                            <Card title="Card Sales" className="text-center"><div className="text-2xl font-bold text-blue-600">R {expCard.toFixed(2)}</div></Card>
                        </div>

                        <Card title="Transaction History">
                            <div className="overflow-x-auto max-h-96">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-slate-100 font-bold text-slate-700 sticky top-0">
                                        <tr>
                                            <th className="p-3">Inv #</th>
                                            <th className="p-3">Date</th>
                                            <th className="p-3">Items</th>
                                            <th className="p-3">Total</th>
                                            <th className="p-3">Pay Method</th>
                                            <th className="p-3">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {allFilteredTx.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-slate-400">No transactions found.</td></tr>}
                                        {allFilteredTx.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(t => (
                                            <tr key={t.id} className={`border-b ${t.isRefund ? 'bg-red-50' : ''}`}>
                                                <td className="p-3">{t.id} {t.isRefund && <span className="text-xs text-red-600 font-bold">(REFUND)</span>}</td>
                                                <td className="p-3">{new Date(t.date).toLocaleString()}</td>
                                                <td className="p-3 truncate max-w-xs">{t.items.length} items</td>
                                                <td className={`p-3 font-bold ${t.isRefund ? 'text-red-600' : ''}`}>R {t.total.toFixed(2)}</td>
                                                <td className="p-3">{t.paymentMethod}</td>
                                                <td className="p-3">
                                                    {!t.isRefund && (
                                                        <Button size="sm" variant="danger" icon={Undo2} onClick={() => handleVoid(t)}>Refund</Button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    </div>
                )}

                {reportMode === 'CASHUP' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card title="Cash Up Calculation">
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded border">
                                    <div><div className="text-xs text-slate-500">System Expected Cash</div><div className="text-xl font-bold">R {expCash.toFixed(2)}</div></div>
                                    <div><div className="text-xs text-slate-500">System Expected Card</div><div className="text-xl font-bold">R {expCard.toFixed(2)}</div></div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <Input label="Counted Cash" type="number" value={cashCount} onChange={e => setCashCount(Number(e.target.value))} />
                                    <Input label="Counted Card" type="number" value={cardCount} onChange={e => setCardCount(Number(e.target.value))} />
                                </div>

                                <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                                    <div>
                                        <div className="text-xs text-slate-500">Cash Variance</div>
                                        <div className={`text-lg font-bold ${(cashCount - expCash) < 0 ? 'text-red-600' : 'text-green-600'}`}>R {(cashCount - expCash).toFixed(2)}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-slate-500">Card Variance</div>
                                        <div className={`text-lg font-bold ${(cardCount - expCard) < 0 ? 'text-red-600' : 'text-green-600'}`}>R {(cardCount - expCard).toFixed(2)}</div>
                                    </div>
                                </div>

                                <Button className="w-full mt-4" onClick={handleSaveCashUp}>Finalize & Save Report</Button>
                            </div>
                        </Card>

                        <Card title="Previous Cash Ups">
                            <div className="overflow-y-auto max-h-96 space-y-2">
                                {cashUps.length === 0 && <div className="text-center text-slate-400 p-4">No reports saved.</div>}
                                {cashUps.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).map(c => (
                                    <div key={c.id} className="p-3 border rounded bg-slate-50 text-sm">
                                        <div className="flex justify-between font-bold">
                                            <span>{new Date(c.timestamp).toLocaleDateString()}</span>
                                            <span>Var: R {(c.varianceCash + c.varianceCard).toFixed(2)}</span>
                                        </div>
                                        <div className="text-xs text-slate-500 mt-1">
                                            Exp: R {(c.expectedCash + c.expectedCard).toFixed(2)} | Count: R {(c.countedCash + c.countedCard).toFixed(2)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>
                )}
            </div>
        );
    };

    const SettingsTab = () => {
        const [localSettings, setLocalSettings] = useState(settings);

        const saveSettings = () => {
            DB.saveSettings(localSettings);
            setSettings(localSettings);
            alert("Settings Saved!");
        };

        const handleBackup = () => {
            const data = DB.exportData();
            const blob = new Blob([data], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `backup_${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
        };

        const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                if (event.target?.result) {
                    if (confirm("This will overwrite all current data. Continue?")) {
                        DB.importData(event.target.result as string);
                    }
                }
            };
            reader.readAsText(file);
        };

        const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) {
                const reader = new FileReader();
                reader.onloadend = () => {
                    if (reader.result) {
                        setLocalSettings({ ...localSettings, logoUrl: reader.result as string });
                    }
                };
                reader.readAsDataURL(file);
            }
        };

        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <Card title="Store Configuration">
                    <div className="space-y-4">
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-slate-700 mb-2">Store Logo</label>
                            <div className="flex items-center gap-4 p-3 border border-slate-200 rounded-lg bg-slate-50">
                                <div className="w-20 h-20 bg-white border rounded flex items-center justify-center overflow-hidden relative">
                                    {localSettings.logoUrl ? (
                                        <img src={localSettings.logoUrl} alt="Logo Preview" className="w-full h-full object-contain" />
                                    ) : (
                                        <ImageIcon className="text-slate-300" size={32} />
                                    )}
                                </div>
                                <div className="flex-1">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleLogoUpload}
                                        className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                    />
                                    <p className="text-xs text-slate-500 mt-2">Upload your store logo (PNG/JPG). It will appear on the POS and Receipts.</p>
                                </div>
                            </div>
                        </div>

                        <Input label="Store Name" value={localSettings.name} onChange={e => setLocalSettings({ ...localSettings, name: e.target.value })} />
                        <Input label="Address" value={localSettings.address} onChange={e => setLocalSettings({ ...localSettings, address: e.target.value })} />
                        <Input label="Contact Number" value={localSettings.contact} onChange={e => setLocalSettings({ ...localSettings, contact: e.target.value })} />
                        <div className="grid grid-cols-2 gap-4">
                            <Input label="VAT Number" value={localSettings.vatNumber} onChange={e => setLocalSettings({ ...localSettings, vatNumber: e.target.value })} />
                            <div className="flex items-center pt-6">
                                <input type="checkbox" id="vatToggle" className="mr-2 h-5 w-5 bg-slate-50 border-slate-300 rounded text-indigo-600" checked={localSettings.enableVat} onChange={e => setLocalSettings({ ...localSettings, enableVat: e.target.checked })} />
                                <label htmlFor="vatToggle">Enable VAT ({localSettings.vatPercentage}%)</label>
                            </div>
                        </div>
                        <Input label="Receipt Footer Message" value={localSettings.thankYouMessage} onChange={e => setLocalSettings({ ...localSettings, thankYouMessage: e.target.value })} />
                        <Button icon={Save} onClick={saveSettings} className="w-full mt-4">Save Configuration</Button>
                    </div>
                </Card>

                <Card title="Data Management">
                    <div>
                        <div className="flex gap-2">
                            <Button variant="secondary" icon={Download} onClick={handleBackup}>Backup</Button>
                            <label className="flex items-center justify-center px-4 py-2 rounded-lg font-medium bg-slate-200 text-slate-800 hover:bg-slate-300 cursor-pointer">
                                <Upload className="w-4 h-4 mr-2" /> Restore
                                <input type="file" className="hidden" accept=".json" onChange={handleRestore} />
                            </label>
                        </div>
                    </div>
                </Card>
            </div>
        );
    };

    // --- Layout ---
    const tabs = [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'inventory', label: 'Inventory', icon: Package },
        { id: 'reports', label: 'Reports & Cash Up', icon: FileText },
        { id: 'users', label: 'Users', icon: Users },
        { id: 'suppliers', label: 'Suppliers', icon: Truck },
        { id: 'customers', label: 'Customers', icon: Users },
        { id: 'settings', label: 'Settings', icon: Settings },
    ];

    return (
        <div className="flex h-screen bg-slate-100">
            <div className="w-64 bg-slate-900 text-white flex flex-col shadow-xl">
                <div className="p-6 border-b border-slate-800">
                    <h1 className="text-2xl font-bold tracking-tight">SIRPOS</h1>
                    <p className="text-slate-400 text-xs uppercase tracking-widest mt-1">Back Office</p>
                </div>
                <nav className="flex-1 p-4 space-y-2 overflow-y-auto no-scrollbar">
                    {tabs.map(t => (
                        <button
                            key={t.id}
                            onClick={() => setActiveTab(t.id)}
                            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all ${activeTab === t.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
                        >
                            <t.icon className="w-5 h-5" />
                            <span className="font-medium text-sm">{t.label}</span>
                        </button>
                    ))}
                </nav>
                <div className="p-4 border-t border-slate-800 space-y-2">
                    <button onClick={onSwitchToPos} className="flex items-center space-x-2 text-slate-400 hover:text-white transition-colors w-full">
                        <ShoppingCart className="w-5 h-5" />
                        <span>Switch to POS</span>
                    </button>
                    <button onClick={onLogout} className="flex items-center space-x-2 text-slate-400 hover:text-white transition-colors w-full">
                        <LogOut className="w-5 h-5" />
                        <span>Logout</span>
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto">
                <header className="bg-white shadow-sm py-4 px-8 flex justify-between items-center">
                    <h2 className="text-xl font-semibold text-slate-800 capitalize">{tabs.find(t => t.id === activeTab)?.label}</h2>
                    <div className="text-sm text-slate-500">Welcome, Admin</div>
                </header>
                <main className="p-8">
                    {activeTab === 'dashboard' && <DashboardTab />}
                    {activeTab === 'inventory' && <InventoryTab />}
                    {activeTab === 'reports' && <ReportsTab />}
                    {activeTab === 'users' && <UsersTab />}
                    {activeTab === 'suppliers' && <SuppliersTab />}
                    {activeTab === 'customers' && <CustomersTab />}
                    {activeTab === 'settings' && <SettingsTab />}
                </main>
            </div>
        </div>
    );
};
