import React, { useState } from 'react';
import { StoreSettings } from '../../types';
import { DB } from '../../services/db';
import { Button, Card, Input } from '../ui';
import { Save, Download, Upload, Image as ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';

interface SettingsTabProps {
    settings: StoreSettings;
    setSettings: (settings: StoreSettings) => void;
    confirm: (options: { title: string; message: string; onConfirm: () => void; }) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ settings, setSettings, confirm }) => {
    const [localSettings, setLocalSettings] = useState(settings);

    const saveSettings = () => {
        DB.saveSettings(localSettings);
        setSettings(localSettings);
        toast.success("Settings Saved!");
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
                confirm({
                    title: 'Restore Data',
                    message: 'Are you sure you want to restore data from this file? This will overwrite all current data.',
                    onConfirm: () => {
                        DB.importData(event.target.result as string);
                    },
                });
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
