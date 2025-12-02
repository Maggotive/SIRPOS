import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { User, UserRole } from '../../types';
import { DB } from '../../services/db';
import { Button, Input, Modal } from '../ui';
import { Plus } from 'lucide-react';
import { hashPassword } from '../../utils/auth';

interface UsersTabProps {
    users: User[];
    setUsers: (users: User[]) => void;
    confirm: (options: { title: string; message: string; onConfirm: () => void; }) => void;
}

export const UsersTab: React.FC<UsersTabProps> = ({ users, setUsers, confirm }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState<Partial<User>>({});

    const handleOpenModal = (user?: User) => {
        if (user) {
            setFormData({ ...user, passwordHash: '' }); // Clear password for editing
        } else {
            setFormData({}); // Clear for new user
        }
        setIsModalOpen(true);
    };

    const handleSave = async () => {
        if (!formData.username) {
            toast.error("Username is required.");
            return;
        }

        let finalPasswordHash: string | undefined;

        if (formData.id) { // Editing an existing user
            const existingUser = users.find(u => u.id === formData.id);
            if (!existingUser) return; // Should not happen

            if (formData.passwordHash) { // If a new password was entered
                finalPasswordHash = await hashPassword(formData.passwordHash);
            } else { // Password field was left blank, so keep the old password
                finalPasswordHash = existingUser.passwordHash;
            }
        } else { // Creating a new user
            if (!formData.passwordHash) {
                toast.error("Password is required for new users.");
                return;
            }
            finalPasswordHash = await hashPassword(formData.passwordHash);
        }

        const newUser: User = {
            id: formData.id || Date.now().toString(),
            username: formData.username,
            passwordHash: finalPasswordHash,
            role: formData.role || UserRole.POS,
        };

        const updated = formData.id
            ? users.map(u => (u.id === formData.id ? newUser : u))
            : [...users, newUser];

        DB.saveUsers(updated);
        setUsers(updated);
        setIsModalOpen(false);
    };

    const handleDelete = (id: string) => {
        confirm({
            title: 'Delete User',
            message: 'Are you sure you want to delete this user? This action cannot be undone.',
            onConfirm: () => {
                const updated = users.filter(u => u.id !== id);
                DB.saveUsers(updated);
                setUsers(updated);
            },
        });
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between">
                <h2 className="text-xl font-bold">User Management</h2>
                <Button icon={Plus} onClick={() => handleOpenModal()}>Add User</Button>
            </div>
            <div className="bg-white rounded-lg shadow">
                {users.map(u => (
                    <div key={u.id} className="flex justify-between items-center p-4 border-b last:border-0">
                        <div>
                            <div className="font-bold">{u.username}</div>
                            <div className="text-xs text-slate-500">{u.role}</div>
                        </div>
                        <div className="flex gap-2">
                            <Button size="sm" variant="secondary" onClick={() => handleOpenModal(u)}>Edit</Button>
                            {u.username !== 'admin' && <Button size="sm" variant="danger" onClick={() => handleDelete(u.id)}>Delete</Button>}
                        </div>
                    </div>
                ))}
            </div>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={formData.id ? "Edit User" : "Add User"}>
                <div className="space-y-4">
                    <Input label="Username" value={formData.username || ''} onChange={e => setFormData({ ...formData, username: e.target.value })} />
                    <Input
                        label="Password"
                        type="password"
                        value={formData.passwordHash || ''}
                        onChange={e => setFormData({ ...formData, passwordHash: e.target.value })}
                        placeholder={formData.id ? "Leave blank to keep current password" : ""}
                    />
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
