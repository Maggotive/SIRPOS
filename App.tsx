import React, { useState } from 'react';
import { LoginView } from './views/LoginView';
import { AdminView } from './views/AdminView';
import { POSView } from './views/POSView';
import { UserRole } from './types';

const App: React.FC = () => {
  const [userRole, setUserRole] = useState<UserRole | null>(null);

  const handleLogin = (role: UserRole) => {
    setUserRole(role);
  };

  const handleLogout = () => {
    setUserRole(null);
  };

  const handleSwitchRole = (role: UserRole) => {
    setUserRole(role);
  };

  if (!userRole) {
    return <LoginView onLogin={handleLogin} />;
  }

  if (userRole === UserRole.ADMIN) {
    return <AdminView onLogout={handleLogout} onSwitchToPos={() => handleSwitchRole(UserRole.POS)} />;
  }

  if (userRole === UserRole.POS) {
    return <POSView onLogout={handleLogout} onSwitchToAdmin={() => handleSwitchRole(UserRole.ADMIN)} />;
  }

  return <div>Unknown Role</div>;
};

export default App;