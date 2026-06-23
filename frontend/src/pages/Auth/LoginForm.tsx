import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../config/supabaseClient'; // On réutilise notre client unique

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Tentative de connexion via Supabase Auth
    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password,
    });

    setLoading(false);

    if (loginError) {
      setError(loginError.message);
    } else {
      console.log("Utilisateur connecté avec succès !", data.user);
      // C'est ici que vous redirigez l'utilisateur ou mettez à jour votre état global
      navigate("/leadbrutecv"); // Redirection vers la page protégée
    }
  };

  return (
    <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '300px' }}>
      <h2>Connexion Employé</h2>
      
      <input 
        type="email" 
        placeholder="Email professionnel" 
        value={email} 
        onChange={e => setEmail(e.target.value)} 
        required 
      />
      <input 
        type="password" 
        placeholder="Mot de passe" 
        value={password} 
        onChange={e => setPassword(e.target.value)} 
        required 
      />

      <button type="submit" disabled={loading}>
        {loading ? 'Connexion...' : 'Se connecter'}
      </button>

      {error && <p style={{ color: 'red' }}>{error}</p>}
    </form>
  );
}