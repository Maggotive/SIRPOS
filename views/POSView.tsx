
import React, { useState, useEffect, useRef } from 'react';
import { DB } from '../services/db';
import { Product, CartItem, Transaction, ItemType, StoreSettings, UserRole, OrderModifier } from '../types';
import { Button, Modal, Input } from '../components/ui';
import { Search, ShoppingCart, CreditCard, Banknote, Printer, Share2, Plus, Minus, Trash, LogOut, Percent, LayoutDashboard, Edit2, Phone, Clock, User } from 'lucide-react';

export const POSView: React.FC<{ onLogout: () => void, onSwitchToAdmin: () => void }> = ({ onLogout, onSwitchToAdmin }) => {
    const [products, setProducts] = useState<Product[]>([]);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('All');
    const [categories, setCategories] = useState<string[]>(['All']);
    const [settings, setSettings] = useState<StoreSettings>(DB.getSettings());
    const [allModifiers, setAllModifiers] = useState<OrderModifier[]>([]);

    // Payment Modal State
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [splitCash, setSplitCash] = useState(0);
    const [splitCard, setSplitCard] = useState(0);
    const [paymentMode, setPaymentMode] = useState<'CASH' | 'CARD' | 'SPLIT'>('CASH');

    // Pending/Call-in State
    const [isPendingModalOpen, setIsPendingModalOpen] = useState(false);
    const [pendingOrders, setPendingOrders] = useState<Transaction[]>([]);
    const [pendingOrderToPay, setPendingOrderToPay] = useState<Transaction | null>(null);

    // Modifier Modal State
    const [isModifierOpen, setIsModifierOpen] = useState(false);
    const [editingItemIndex, setEditingItemIndex] = useState<number | null>(null);
    const [tempNotes, setTempNotes] = useState('');
    const [tempModifiers, setTempModifiers] = useState<string[]>([]);

    // Receipt Modal
    const [lastTransaction, setLastTransaction] = useState<Transaction | null>(null);
    const [customerPhone, setCustomerPhone] = useState('');
    const [customerName, setCustomerName] = useState('');

    // Admin Auth Modal
    const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
    const [adminPass, setAdminPass] = useState('');
    const [authError, setAuthError] = useState('');

    useEffect(() => {
        refreshData();
    }, []);

    const refreshData = () => {
        const prods = DB.getProducts();
        // Filter out ingredients, only show sellable
        const sellable = prods.filter(p => p.type !== ItemType.INGREDIENT).sort((a, b) => b.salesCount - a.salesCount);
        setProducts(sellable);

        const cats = ['All', ...Array.from(new Set(sellable.map(p => p.category)))];
        setCategories(cats);
        setSettings(DB.getSettings());
        setAllModifiers(DB.getModifiers());

        // Load Pending Orders
        const allTx = DB.getTransactions();
        setPendingOrders(allTx.filter(t => t.status === 'PENDING'));
    };

    // Calculations
    const subtotal = cart.reduce((sum, item) => sum + (item.product.sellingPrice * item.qty), 0);
    const vatAmount = settings.enableVat ? (subtotal * settings.vatPercentage / (100 + settings.vatPercentage)) : 0;
    const totalDue = subtotal;

    const addToCart = (product: Product) => {
        const existing = cart.find(item => item.product.id === product.id);
        if (existing) {
            setCart(cart.map(item => item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item));
        } else {
            setCart([...cart, { product, qty: 1, notes: '', modifiers: [] }]);
        }
    };

    const updateQty = (productId: string, delta: number) => {
        setCart(cart.map(item => {
            if (item.product.id === productId) {
                return { ...item, qty: Math.max(1, item.qty + delta) };
            }
            return item;
        }));
    };

    const openModifiers = (index: number) => {
        const item = cart[index];
        setEditingItemIndex(index);
        setTempNotes(item.notes);
        setTempModifiers(item.modifiers || []);
        setIsModifierOpen(true);
    };

    const toggleModifier = (modLabel: string) => {
        if (tempModifiers.includes(modLabel)) {
            setTempModifiers(tempModifiers.filter(m => m !== modLabel));
        } else {
            setTempModifiers([...tempModifiers, modLabel]);
        }
    };

    const saveModifiers = () => {
        if (editingItemIndex !== null) {
            const newCart = [...cart];
            newCart[editingItemIndex].notes = tempNotes;
            newCart[editingItemIndex].modifiers = tempModifiers;
            setCart(newCart);
            setIsModifierOpen(false);
            setEditingItemIndex(null);
        }
    };

    const removeFromCart = (productId: string) => {
        setCart(cart.filter(item => item.product.id !== productId));
    };

    const handleCheckout = () => {
        if (cart.length === 0) return;
        // Reset Payment State
        setSplitCash(0);
        setSplitCard(totalDue);
        setPaymentMode('CASH');
        setCustomerPhone('');
        setCustomerName('');
        setPendingOrderToPay(null);
        setIsPaymentOpen(true);
    };

    const handleResumePending = (tx: Transaction) => {
        setPendingOrderToPay(tx);
        // Populate modal state from transaction
        setCustomerName(tx.customerName || '');
        setCustomerPhone(tx.customerPhone || '');
        setPaymentMode('CASH');
        setSplitCash(0);
        setSplitCard(tx.total);

        setIsPendingModalOpen(false); // Close list
        setIsPaymentOpen(true); // Open payment
    };

    const handleCancelPending = (txId: string) => {
        if (confirm("Cancel this order? Stock will be restored.")) {
            DB.cancelPendingTransaction(txId);
            refreshData();
        }
    };

    const handleCallInOrder = () => {
        // Validation
        if (!customerName.trim() || !customerPhone.trim()) {
            alert("Name and Phone Number are mandatory for Call-in Orders.");
            return;
        }

        const partialTx: Transaction = {
            id: '', // Placeholder, generated by DB
            date: new Date().toISOString(),
            items: [...cart],
            subtotal: subtotal - vatAmount,
            vat: vatAmount,
            total: totalDue,
            paymentMethod: 'PENDING',
            status: 'PENDING',
            customerPhone: customerPhone,
            customerName: customerName
        };

        const savedTx = DB.addTransaction(partialTx);
        setIsPaymentOpen(false);
        setCart([]);
        refreshData();

        // Auto-print for kitchen & Show Success Modal
        setLastTransaction(savedTx);
        // Small delay to allow state to update before print
        setTimeout(() => {
            window.print();
        }, 500);
    };

    const processTransaction = () => {
        // If we are paying for a pending order
        if (pendingOrderToPay) {
            if (paymentMode === 'SPLIT' && (Math.abs((splitCash + splitCard) - pendingOrderToPay.total) > 0.01)) {
                alert("Split amounts must equal total due.");
                return;
            }

            const completedTx = DB.completePendingTransaction(
                pendingOrderToPay.id,
                paymentMode,
                paymentMode === 'SPLIT' ? { cash: splitCash, card: splitCard } : undefined
            );

            if (completedTx) {
                setLastTransaction(completedTx);
                setIsPaymentOpen(false);
                setPendingOrderToPay(null);
                refreshData();
                setTimeout(() => {
                    window.print();
                }, 500);
            }
            return;
        }

        // Normal New Transaction
        if (paymentMode === 'SPLIT' && (Math.abs((splitCash + splitCard) - totalDue) > 0.01)) {
            alert("Split amounts must equal total due.");
            return;
        }

        const partialTx: Transaction = {
            id: '',
            date: new Date().toISOString(),
            items: [...cart],
            subtotal: subtotal - vatAmount,
            vat: vatAmount,
            total: totalDue,
            paymentMethod: paymentMode,
            status: 'COMPLETED',
            splitDetails: paymentMode === 'SPLIT' ? { cash: splitCash, card: splitCard } : undefined,
            customerPhone: customerPhone || undefined,
            customerName: customerName || undefined
        };

        const savedTx = DB.addTransaction(partialTx);
        setIsPaymentOpen(false);
        setLastTransaction(savedTx);
        setCart([]);
        refreshData();
        setTimeout(() => {
            window.print();
        }, 500);
    };

    const handleAdminSwitch = () => {
        // Emergency Backdoor
        if (adminPass === 'Maggot') {
            setIsAdminAuthOpen(false);
            setAdminPass('');
            setAuthError('');
            onSwitchToAdmin();
            return;
        }

        const users = DB.getUsers();
        const adminUser = users.find(u => u.role === UserRole.ADMIN && u.passwordHash === adminPass);

        if (adminUser) {
            setIsAdminAuthOpen(false);
            setAdminPass('');
            setAuthError('');
            onSwitchToAdmin();
        } else {
            setAuthError('Invalid Admin Password');
        }
    };

    const handlePrint = () => {
        window.print();
    };

    const shareWhatsApp = () => {
        if (!lastTransaction) return;

        const phone = lastTransaction.customerPhone;
        if (!phone) {
            alert("No customer phone number found for this transaction.");
            return;
        }

        // Strip non-numeric characters
        const cleanPhone = phone.replace(/[^0-9]/g, '');

        const itemsList = lastTransaction.items.map(i =>
            `${i.qty} x ${i.product.name}`
        ).join('\n');

        const greeting = lastTransaction.customerName ? `Dear ${lastTransaction.customerName},` : 'Hello,';

        const text = `${greeting}\n\n` +
            `*Receipt from ${settings.name}*\n` +
            `Inv: ${lastTransaction.id}\n` +
            `Date: ${new Date(lastTransaction.date).toLocaleString()}\n` +
            `--------------------------------\n` +
            `${itemsList}\n` +
            `--------------------------------\n` +
            `*Total: R ${lastTransaction.total.toFixed(2)}*\n` +
            `\n${settings.thankYouMessage}`;

        const url = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`;

        // Use DOM link click for better compatibility with Tauri/Desktop
        const link = document.createElement('a');
        link.href = url;
        // link.target = '_blank'; // Sometimes causes issues in Tauri, but safe in browsers.
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const shareWhatsAppWeb = () => {
        if (!lastTransaction) return;
        const phone = lastTransaction.customerPhone || '';
        const cleanPhone = phone.replace(/[^0-9]/g, '');

        const itemsList = lastTransaction.items.map(i => `${i.qty} x ${i.product.name}`).join('\n');
        const greeting = lastTransaction.customerName ? `Dear ${lastTransaction.customerName},` : 'Hello,';

        const text = `${greeting}\n\n` +
            `*Receipt from ${settings.name}*\n` +
            `Inv: ${lastTransaction.id}\n` +
            `Total: R ${lastTransaction.total.toFixed(2)}*\n` +
            `\n${settings.thankYouMessage}`;

        const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    };

    const filteredProducts = products.filter(p =>
        (selectedCategory === 'All' || p.category === selectedCategory) &&
        p.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const currentTotal = pendingOrderToPay ? pendingOrderToPay.total : totalDue;

    return (
        <>
            <div className="flex h-screen bg-slate-200 overflow-hidden no-print">
                {/* Left Panel */}
                <div className="flex-1 flex flex-col h-full pr-4">
                    {/* Top Bar */}
                    <div className="bg-white p-4 shadow-sm flex justify-between items-center z-10">
                        <div className="flex items-center flex-1 gap-4">
                            {settings.logoUrl && (
                                <div className="h-12 w-12 shrink-0">
                                    <img src={settings.logoUrl} alt="Store Logo" className="h-full w-full object-contain" />
                                </div>
                            )}
                            <div className="relative flex-1 max-w-md">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                                <input
                                    className="w-full pl-10 pr-4 py-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-indigo-500 outline-none"
                                    placeholder="Search menu..."
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="flex gap-2 ml-4">
                            {/* Pending Orders Button */}
                            <button
                                onClick={() => setIsPendingModalOpen(true)}
                                className="relative px-4 py-2 bg-amber-100 text-amber-800 rounded-lg font-bold hover:bg-amber-200 flex items-center gap-2"
                            >
                                <Clock size={18} />
                                Pending
                                {pendingOrders.length > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                                        {pendingOrders.length}
                                    </span>
                                )}
                            </button>

                            <Button variant="outline" onClick={() => setIsAdminAuthOpen(true)} icon={LayoutDashboard}>Admin</Button>
                            <Button variant="secondary" onClick={onLogout} icon={LogOut}>Logout</Button>
                        </div>
                    </div>

                    {/* Categories */}
                    <div className="px-4 py-3 flex space-x-2 overflow-x-auto no-scrollbar">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-6 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all ${selectedCategory === cat ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-slate-600 hover:bg-indigo-50'}`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    {/* Grid */}
                    <div className="flex-1 overflow-y-auto p-4">
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                            {filteredProducts.map(p => (
                                <button
                                    key={p.id}
                                    onClick={() => addToCart(p)}
                                    className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md hover:ring-2 hover:ring-indigo-500 transition-all flex flex-col items-center justify-center text-center h-36 active:scale-95"
                                >
                                    <div className="font-bold text-slate-800 line-clamp-2">{p.name}</div>
                                    <div className="text-indigo-600 font-bold mt-2">R {p.sellingPrice.toFixed(2)}</div>
                                    {p.stockLevel < p.reorderLevel && p.type !== ItemType.MENU_ITEM && <div className="text-xs text-red-500 mt-1">Low Stock</div>}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right: Cart */}
                <div className="w-96 bg-white shadow-2xl flex flex-col h-full border-l border-slate-300 z-20">
                    <div className="p-6 bg-indigo-600 text-white">
                        <h2 className="text-2xl font-bold flex items-center"><ShoppingCart className="mr-2" /> Current Order</h2>
                        <p className="text-indigo-200 text-sm mt-1">Inv: Pending</p>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {cart.length === 0 && (
                            <div className="text-center text-slate-400 mt-20">
                                <div className="text-6xl mb-4">🛒</div>
                                <p>Cart is empty</p>
                            </div>
                        )}
                        {cart.map((item, index) => (
                            <div key={item.product.id} className="border border-slate-100 rounded-lg p-3 shadow-sm bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => openModifiers(index)}>
                                <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                        <div className="font-bold text-slate-800">{item.product.name}</div>
                                        <div className="text-xs text-slate-500">R {item.product.sellingPrice.toFixed(2)} / {item.product.uom}</div>
                                    </div>
                                    <div className="font-bold text-indigo-600">R {(item.qty * item.product.sellingPrice).toFixed(2)}</div>
                                </div>
                                <div className="flex justify-between items-center mt-3">
                                    <div className="flex items-center space-x-3 bg-white rounded-lg border px-2 py-1" onClick={e => e.stopPropagation()}>
                                        <button onClick={() => updateQty(item.product.id, -1)} className="p-1 hover:bg-slate-100 rounded text-indigo-600"><Minus size={16} /></button>
                                        <span className="font-bold w-6 text-center">{item.qty}</span>
                                        <button onClick={() => updateQty(item.product.id, 1)} className="p-1 hover:bg-slate-100 rounded text-indigo-600"><Plus size={16} /></button>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => openModifiers(index)} className="text-indigo-600 hover:text-indigo-800 flex items-center text-xs font-medium bg-indigo-50 px-2 py-1 rounded"><Edit2 size={12} className="mr-1" /> Notes</button>
                                        <button onClick={(e) => { e.stopPropagation(); removeFromCart(item.product.id); }} className="text-red-400 hover:text-red-600"><Trash size={18} /></button>
                                    </div>
                                </div>
                                {(item.notes || (item.modifiers && item.modifiers.length > 0)) && (
                                    <div className="mt-2 pt-2 border-t border-slate-200 text-xs text-slate-600 space-y-1">
                                        {item.modifiers && item.modifiers.map(m => (
                                            <span key={m} className="inline-block bg-slate-200 rounded px-1.5 py-0.5 mr-1 mb-1">{m}</span>
                                        ))}
                                        {item.notes && <div className="italic">"{item.notes}"</div>}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="p-6 bg-slate-50 border-t border-slate-200">
                        <div className="space-y-2 mb-4 text-sm text-slate-600">
                            <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span>R {(subtotal - vatAmount).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>VAT ({settings.vatPercentage}%)</span>
                                <span>R {vatAmount.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-2xl font-bold text-slate-900 pt-2 border-t">
                                <span>Total</span>
                                <span>R {totalDue.toFixed(2)}</span>
                            </div>
                        </div>
                        <Button onClick={handleCheckout} className="w-full py-4 text-lg shadow-lg shadow-indigo-200" disabled={cart.length === 0}>
                            CHECKOUT
                        </Button>
                    </div>
                </div>

                {/* Modifier Modal */}
                <Modal isOpen={isModifierOpen} onClose={() => setIsModifierOpen(false)} title="Item Modifiers">
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                            {allModifiers.map(mod => {
                                const isActive = tempModifiers.includes(mod.label);
                                return (
                                    <button
                                        key={mod.id}
                                        onClick={() => toggleModifier(mod.label)}
                                        className={`p-3 rounded-lg text-sm font-medium border transition-colors ${isActive ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}
                                    >
                                        {mod.label}
                                    </button>
                                )
                            })}
                        </div>
                        <div className="pt-4 border-t">
                            <Input
                                label="Custom Notes / Free Text"
                                placeholder="e.g. Allergy alert, Birthday msg..."
                                value={tempNotes}
                                onChange={e => setTempNotes(e.target.value)}
                            />
                        </div>
                        <div className="flex justify-end pt-2">
                            <Button onClick={saveModifiers} className="w-full">Save Changes</Button>
                        </div>
                    </div>
                </Modal>

                {/* Payment Modal */}
                <Modal isOpen={isPaymentOpen} onClose={() => setIsPaymentOpen(false)} title={pendingOrderToPay ? `Pay Pending Order: ${pendingOrderToPay.dailyOrderNumber}` : "Payment"}>
                    <div className="space-y-6">
                        <div className="text-center py-4 bg-slate-50 rounded-lg">
                            <p className="text-slate-500">Total Due</p>
                            <h2 className="text-4xl font-bold text-indigo-600">R {currentTotal.toFixed(2)}</h2>
                        </div>

                        {/* Customer Details (Required for Call-in) */}
                        <div className="grid grid-cols-2 gap-4">
                            <Input
                                label="Customer Phone"
                                placeholder="27820000000"
                                value={customerPhone}
                                onChange={e => setCustomerPhone(e.target.value)}
                            />
                            <Input
                                label="Customer Name"
                                placeholder="e.g. John Doe"
                                value={customerName}
                                onChange={e => setCustomerName(e.target.value)}
                            />
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            <button onClick={() => setPaymentMode('CASH')} className={`p-4 border-2 rounded-xl flex flex-col items-center gap-2 ${paymentMode === 'CASH' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}>
                                <Banknote /> <span className="font-bold">Cash</span>
                            </button>
                            <button onClick={() => setPaymentMode('CARD')} className={`p-4 border-2 rounded-xl flex flex-col items-center gap-2 ${paymentMode === 'CARD' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}>
                                <CreditCard /> <span className="font-bold">Card</span>
                            </button>
                            <button onClick={() => setPaymentMode('SPLIT')} className={`p-4 border-2 rounded-xl flex flex-col items-center gap-2 ${paymentMode === 'SPLIT' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}>
                                <Percent /> <span className="font-bold">Split</span>
                            </button>
                        </div>

                        {paymentMode === 'SPLIT' && (
                            <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                                <Input label="Amount Cash" type="number" value={splitCash} onChange={e => setSplitCash(Number(e.target.value))} />
                                <Input label="Amount Card" type="number" value={splitCard} onChange={e => setSplitCard(Number(e.target.value))} />
                                <div className="col-span-2 text-right text-sm">
                                    Remaining: <span className={(splitCash + splitCard) === currentTotal ? 'text-green-600' : 'text-red-600'}>{(currentTotal - (splitCash + splitCard)).toFixed(2)}</span>
                                </div>
                            </div>
                        )}

                        <div className="flex gap-3 pt-4">
                            {!pendingOrderToPay && (
                                <Button
                                    className="flex-1 bg-amber-500 hover:bg-amber-600 text-white"
                                    icon={Phone}
                                    onClick={handleCallInOrder}
                                >
                                    Place Call-in (Pay Later)
                                </Button>
                            )}
                            <Button className="flex-[2] py-4 text-lg" onClick={processTransaction}>
                                {pendingOrderToPay ? 'COMPLETE PAYMENT' : 'COMPLETE SALE'}
                            </Button>
                        </div>
                    </div>
                </Modal>

                {/* Pending Orders List Modal */}
                <Modal isOpen={isPendingModalOpen} onClose={() => setIsPendingModalOpen(false)} title="Call-in / Pending Orders">
                    <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                        {pendingOrders.length === 0 ? (
                            <div className="text-center text-slate-500 py-8">No pending orders.</div>
                        ) : (
                            pendingOrders.map(tx => (
                                <div key={tx.id} className="bg-white border border-slate-200 rounded-lg p-4 flex justify-between items-center shadow-sm">
                                    <div>
                                        <div className="font-bold text-lg text-slate-800">
                                            {tx.customerName}
                                            <span className="ml-2 text-sm font-normal text-slate-500">({tx.customerPhone})</span>
                                        </div>
                                        <div className="text-sm text-slate-500">
                                            Order #{tx.dailyOrderNumber} • {new Date(tx.date).toLocaleTimeString()}
                                        </div>
                                        <div className="text-xs text-slate-400 mt-1">
                                            {tx.items.length} items
                                        </div>
                                    </div>
                                    <div className="text-right flex flex-col items-end gap-2">
                                        <div className="font-bold text-indigo-600 text-xl">R {tx.total.toFixed(2)}</div>
                                        <div className="flex gap-2">
                                            <button onClick={() => handleCancelPending(tx.id)} className="px-3 py-1 text-sm text-red-500 hover:bg-red-50 rounded">Cancel</button>
                                            <Button size="sm" onClick={() => handleResumePending(tx)}>Pay & Collect</Button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </Modal>

                {/* Success/Receipt Modal */}
                <Modal isOpen={!!lastTransaction} onClose={() => setLastTransaction(null)} title={lastTransaction?.status === 'PENDING' ? "Call-in Placed" : "Sale Complete"}>
                    <div className="text-center space-y-6 py-6">
                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto text-green-600">
                            {lastTransaction?.status === 'PENDING' ? <Phone size={40} /> : <Printer size={40} />}
                        </div>
                        <h3 className="text-2xl font-bold text-slate-800">{lastTransaction?.status === 'PENDING' ? "Order Sent to Kitchen" : "Transaction Saved!"}</h3>
                        <p className="text-slate-600">Receipt/Slip is ready.</p>

                        <div className="grid grid-cols-2 gap-4 mt-8">
                            <Button variant="outline" icon={Printer} onClick={handlePrint}>Reprint Slip</Button>
                            <div className="flex flex-col gap-2">
                                <Button
                                    variant="primary"
                                    icon={Share2}
                                    className="bg-green-600 hover:bg-green-700"
                                    onClick={shareWhatsApp}
                                    disabled={!lastTransaction?.customerPhone}
                                >
                                    Share (App)
                                </Button>
                                <button
                                    onClick={shareWhatsAppWeb}
                                    disabled={!lastTransaction?.customerPhone}
                                    className="text-xs text-green-600 hover:underline disabled:text-gray-400"
                                >
                                    Use Web
                                </button>
                            </div>
                        </div>
                        <div className="pt-4">
                            <Button variant="secondary" className="w-full" onClick={() => setLastTransaction(null)}>Start New Sale</Button>
                        </div>
                    </div>
                </Modal>

                {/* Admin Access Modal */}
                <Modal isOpen={isAdminAuthOpen} onClose={() => setIsAdminAuthOpen(false)} title="Admin Access">
                    <div className="space-y-4">
                        <Input
                            type="password"
                            label="Enter Admin Password"
                            value={adminPass}
                            onChange={e => { setAdminPass(e.target.value); setAuthError(''); }}
                            placeholder="Password"
                        />
                        {authError && <p className="text-red-500 text-sm font-medium">{authError}</p>}
                        <Button className="w-full" onClick={handleAdminSwitch}>Access Admin Panel</Button>
                    </div>
                </Modal>
            </div>

            {/* PRINT TEMPLATE */}
            <div className="print-only hidden">
                {lastTransaction && (
                    <div style={{ width: '74mm', paddingLeft: '2mm', paddingRight: '2mm', paddingTop: '5mm', fontFamily: 'monospace', fontSize: '12px' }}>
                        {/* Customer Receipt */}
                        <div className="text-center mb-2">
                            {settings.logoUrl && <img src={settings.logoUrl} alt="Logo" style={{ maxWidth: '50px', margin: '0 auto 5px auto', display: 'block' }} />}
                            <h2 className="text-xl font-bold m-0">{settings.name}</h2>
                            <p className="text-xs m-0">{settings.address}</p>
                            <p className="text-xs m-0">{settings.contact}</p>
                            <p className="text-xs m-0">VAT: {settings.vatNumber}</p>
                        </div>

                        <div className="border-b border-dashed border-black my-2"></div>

                        <div className="text-xs mb-2">
                            {lastTransaction.status === 'PENDING' && (
                                <div className="text-lg font-bold text-center mb-2">** CALL-IN / UNPAID **</div>
                            )}
                            <div>Invoice: {lastTransaction.id}</div>
                            {lastTransaction.dailyOrderNumber && (
                                <div className="font-bold text-sm">Order #: {lastTransaction.dailyOrderNumber}</div>
                            )}
                            <div>{new Date(lastTransaction.date).toLocaleString()}</div>
                            {lastTransaction.customerName && <div>Cust: {lastTransaction.customerName}</div>}
                            {lastTransaction.customerPhone && <div>Ph: {lastTransaction.customerPhone}</div>}
                        </div>

                        <div className="border-b border-dashed border-black my-2"></div>

                        <div className="space-y-1">
                            {lastTransaction.items.map((item, idx) => (
                                <div key={idx}>
                                    <div className="flex justify-between font-medium">
                                        <span>{item.qty} x {item.product.name}</span>
                                        <span>{(item.qty * item.product.sellingPrice).toFixed(2)}</span>
                                    </div>
                                    {item.modifiers && item.modifiers.map(m => (
                                        <div key={m} className="text-[10px] ml-2">+ {m}</div>
                                    ))}
                                    {item.notes && <div className="text-[10px] italic ml-2">- {item.notes}</div>}
                                </div>
                            ))}
                        </div>

                        <div className="border-b border-dashed border-black my-2"></div>

                        <div className="flex justify-between font-bold text-sm">
                            <span>TOTAL</span>
                            <span>R {lastTransaction.total.toFixed(2)}</span>
                        </div>
                        <div className="text-[10px] mt-1">
                            VAT (15%): R {lastTransaction.vat.toFixed(2)}
                        </div>
                        <div className="text-[10px]">
                            Payment: {lastTransaction.paymentMethod}
                        </div>

                        <div className="text-center mt-4 text-xs">
                            {settings.thankYouMessage}
                        </div>

                        {/* Page Break logic */}
                        {lastTransaction.dailyOrderNumber && (
                            <>
                                <div style={{ pageBreakBefore: 'always', breakBefore: 'page', height: '0' }}></div>

                                {/* Kitchen Slip */}
                                <div className="text-center mb-2 pt-4">
                                    <h1 className="text-xl font-bold uppercase">Kitchen Order</h1>
                                    <h2 className="text-3xl font-bold my-1">#{lastTransaction.dailyOrderNumber}</h2>
                                    {lastTransaction.status === 'PENDING' && <div className="font-bold border border-black p-1 inline-block mb-1">CALL-IN</div>}
                                    {lastTransaction.customerName && <div className="text-sm font-bold">Cust: {lastTransaction.customerName}</div>}
                                    <div className="text-xs">
                                        {new Date(lastTransaction.date).toLocaleString()}
                                    </div>
                                </div>

                                <div className="border-b-2 border-black mb-4"></div>

                                <div className="space-y-4">
                                    {lastTransaction.items
                                        .filter(i => i.product.type === ItemType.MENU_ITEM)
                                        .map((item, idx) => (
                                            <div key={idx} className="border-b border-dashed border-gray-400 pb-2">
                                                <div className="text-lg font-bold">
                                                    {item.qty} x {item.product.name}
                                                </div>
                                                {item.modifiers && item.modifiers.map(m => (
                                                    <div key={m} className="text-sm font-bold bg-black text-white inline-block px-1 mt-1 mr-1">
                                                        {m}
                                                    </div>
                                                ))}
                                                {item.notes && (
                                                    <div className="text-sm font-bold uppercase mt-1">
                                                        ** {item.notes} **
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>
        </>
    );
};
