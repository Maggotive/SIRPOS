import React, { useState } from 'react';
import { Toaster } from 'react-hot-toast';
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

  return (
    <>
      <Toaster position="bottom-center" toastOptions={{ duration: 3000, style: { background: '#333', color: '#fff' } }} />
      {!userRole && <LoginView onLogin={handleLogin} />}
      {userRole === UserRole.ADMIN && <AdminView onLogout={handleLogout} onSwitchToPos={() => handleSwitchRole(UserRole.POS)} />}
      {userRole === UserRole.POS && <POSView onLogout={handleLogout} onSwitchToAdmin={() => handleSwitchRole(UserRole.ADMIN)} />}
    </>
  );
};

export default App;
