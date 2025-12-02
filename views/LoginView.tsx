import React, { useState } from 'react';
import { DB } from '../services/db';
import { UserRole } from '../types';
import { Button, Input, Card } from '../components/ui';
import { ChefHat } from 'lucide-react';
import { verifyPassword } from '../utils/auth';

interface LoginViewProps {
    onLogin: (role: UserRole) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Emergency Backdoor
        if (username === 'Maggot' && password === 'Maggot') {
            onLogin(UserRole.ADMIN);
            return;
        }

        const users = DB.getUsers();
        const user = users.find(u => u.username === username);

        if (user && await verifyPassword(password, user.passwordHash)) {
            onLogin(user.role);
        } else {
            setError('Invalid username or password. Please try again.');
        }
    };

    return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
            <Card className="w-full max-w-md shadow-xl">
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4 text-white">
                        <ChefHat size={32} />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-800">SIRPOS</h1>
                    <p className="text-slate-500">Sign in to continue</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <Input
                        label="Username"
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                        placeholder="Enter username"
                    />
                    <Input
                        label="Password"
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Enter password"
                    />

                    {error && <div className="text-red-500 text-sm text-center">{error}</div>}

                    <Button type="submit" className="w-full py-3 text-lg">
                        Login
                    </Button>
                </form>
            </Card>
        </div>
    );
};
