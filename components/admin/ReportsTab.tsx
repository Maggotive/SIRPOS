import React, { useState } from 'react';
import { Transaction, CashUpReport } from '../../types';
import { DB } from '../../services/db';
import { Button, Card, Input } from '../ui';
import { FileText, ClipboardCheck, Undo2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface ReportsTabProps {
    transactions: Transaction[];
    cashUps: CashUpReport[];
    refreshData: () => void;
    confirm: (options: { title: string; message: string; onConfirm: () => void; }) => void;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({ transactions, cashUps, refreshData, confirm }) => {
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [reportMode, setReportMode] = useState<'SALES' | 'CASHUP'>('SALES');
    const [cashCount, setCashCount] = useState(0);
    const [cardCount, setCardCount] = useState(0);

    const filteredTx = transactions.filter(t => {
        const d = t.date.split('T')[0];
        return d >= startDate && d <= endDate && !t.isRefund;
    });

    const allFilteredTx = transactions.filter(t => {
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
        refreshData();
        toast.success("Cash Up Saved!");
        setCashCount(0);
        setCardCount(0);
    };

    const handleVoid = (tx: Transaction) => {
        confirm({
            title: 'Refund Transaction',
            message: `Are you sure you want to refund Transaction ${tx.id}? This will reverse stock and sales.`,
            onConfirm: () => {
                const refundTx: Transaction = {
                    ...tx,
                    id: `REF-${tx.id}`,
                    date: new Date().toISOString(),
                    isRefund: true,
                    originalTransactionId: tx.id,
                    total: -tx.total,
                    subtotal: -tx.subtotal,
                    vat: -tx.vat,
                    items: tx.items.map(i => ({ ...i, qty: -i.qty })),
                    splitDetails: tx.splitDetails ? { cash: -tx.splitDetails.cash, card: -tx.splitDetails.card } : undefined
                };

                DB.addTransaction(refundTx);
                refreshData();
                toast.success("Refund Processed");
            },
        });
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
