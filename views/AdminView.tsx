import React, { useState, useEffect } from 'react';
import { DB } from '../services/db';
import { User, Product, Supplier, StoreSettings, Transaction, UserRole, CashUpReport, Customer, OrderModifier } from '../types';
import { LayoutDashboard, Users, Package, Truck, Settings, LogOut, ShoppingCart, FileText } from 'lucide-react';
import { ConfirmationModal } from '../components/ui';
import { useConfirmation } from '../hooks/useConfirmation';
import {
    DashboardTab,
    InventoryTab,
    UsersTab,
    SuppliersTab,
    CustomersTab,
    ReportsTab,
    SettingsTab,
} from '../components/admin';

export const AdminView: React.FC<{ onLogout: () => void, onSwitchToPos: () => void }> = ({ onLogout, onSwitchToPos }) => {
    const { confirm, handleClose, handleConfirm, isOpen, title, message } = useConfirmation();
    const [activeTab, setActiveTab] = useState('dashboard');
    const [products, setProducts] = useState<Product[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [settings, setSettings] = useState<StoreSettings>(DB.getSettings());
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [cashUps, setCashUps] = useState<CashUpReport[]>([]);
    const [modifiers, setModifiers] = useState<OrderModifier[]>([]);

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
        <>
            <ConfirmationModal
                isOpen={isOpen}
                onClose={handleClose}
                onConfirm={handleConfirm}
                title={title}
                message={message}
            />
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
                        {activeTab === 'dashboard' && <DashboardTab transactions={transactions} products={products} />}
                        {activeTab === 'inventory' && <InventoryTab products={products} setProducts={setProducts} modifiers={modifiers} setModifiers={setModifiers} />}
                        {activeTab === 'reports' && <ReportsTab transactions={transactions} cashUps={cashUps} refreshData={refreshData} confirm={confirm} />}
                        {activeTab === 'users' && <UsersTab users={users} setUsers={setUsers} confirm={confirm} />}
                        {activeTab === 'suppliers' && <SuppliersTab suppliers={suppliers} setSuppliers={setSuppliers} />}
                        {activeTab === 'customers' && <CustomersTab customers={customers} />}
                        {activeTab === 'settings' && <SettingsTab settings={settings} setSettings={setSettings} confirm={confirm} />}
                    </main>
                </div>
            </div>
        </>
    );
};
