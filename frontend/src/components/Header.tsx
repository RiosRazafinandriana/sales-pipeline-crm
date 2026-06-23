// src/components/Header.tsx
import { useNavigate } from 'react-router-dom';
import { supabase } from '../config/supabaseClient';
import { useAuth } from '../context/AuthContext';

export default function Header() {
  const { session } = useAuth();
  const navigate = useNavigate();

  if (!session) return null; // invisible sur /login

  const handleLogout = async () => {
    await supabase.auth.signOut(); // supprime le JWT du localStorage
    navigate('/login');
  };

  return (
    <header style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '12px 24px',
      borderBottom: '1px solid #e5e7eb',
      backgroundColor: '#ffffff',
    }}>
      <span style={{ fontWeight: 600 }}>CRM</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <span style={{ color: '#6b7280', fontSize: '14px' }}>
          {session.user.email}
        </span>
        <button onClick={handleLogout} style={{
          padding: '6px 14px',
          backgroundColor: '#ef4444',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
        }}>
          Se déconnecter
        </button>
      </div>
    </header>
  );
}