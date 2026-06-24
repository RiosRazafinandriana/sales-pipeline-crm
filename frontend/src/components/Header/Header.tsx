// src/components/Header.tsx
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../config/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import styles from './Header.module.css';

function getInitials(email: string): string {
  const name = email.split('@')[0];
  const parts = name.split(/[._-]/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export default function Header() {
  const { session } = useAuth();
  const navigate = useNavigate();

  if (!session) return null;

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  const initials = getInitials(session.user.email ?? '');
  const displayName = session.user.user_metadata?.full_name ?? session.user.email;

  return (
    <header className={styles.header}>
      <div className={styles.search}>
        <i className="ti ti-search" aria-hidden="true" />
        <span>Rechercher</span>
      </div>

      <span className={styles.title}>CRM</span>

      <div className={styles.right}>
        <button className={styles.bellBtn} aria-label="Notifications">
          <i className="ti ti-bell" aria-hidden="true" />
          <span className={styles.bellDot} />
        </button>

        <div className={styles.user} onClick={handleLogout} title="Se déconnecter">
          <div className={styles.avatar}>{initials}</div>
          <span className={styles.username}>{displayName}</span>
          <i className="ti ti-chevron-down" aria-hidden="true" style={{ fontSize: 12, color: '#6C7289' }} />
        </div>
      </div>
    </header>
  );
}