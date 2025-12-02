import React from 'react';
import { Card } from '../../components/ui';
import { ResponsiveContainer, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, Line } from 'recharts';
import { Transaction, Product } from '../../types';

interface DashboardTabProps {
    transactions: Transaction[];
    products: Product[];
}

export const DashboardTab: React.FC<DashboardTabProps> = ({ transactions, products }) => {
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
