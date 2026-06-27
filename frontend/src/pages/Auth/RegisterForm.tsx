// import { useState } from 'react';
// import { supabase } from '../../config/supabaseClient'; // On importe le client créé au-dessus

// export default function RegisterForm() {
//   const [email, setEmail] = useState('');
//   const [password, setPassword] = useState('');
//   const [firstname, setFirstname] = useState('');
//   const [lastname, setLastname] = useState('');
//   const [loading, setLoading] = useState(false);
//   const [message, setMessage] = useState({ type: '', content: '' });

//   const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
//     e.preventDefault();
//     setLoading(true);
//     setMessage({ type: '', content: '' });

//     // Inscription via l'auth native
//     // const { data, error } = await supabase.auth.signUp({
//     //   email,
//     //   password,
//     //   options: {
//     //     data: { firstname, lastname } // Transmis à trigger Postgres
//     //   }
//     // });

//     setLoading(false);

//     if (error) {
//       setMessage({ type: 'error', content: error.message });
//     } else {
//       setMessage({ type: 'success', content: 'Inscription réussie ! Vérifiez vos e-mails.' });
//     }
//   };

//   return (
//     <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '300px' }}>
//       <h2>Nouvel Employé</h2>

//       <input type="text" placeholder="Prénom" value={firstname} onChange={e => setFirstname(e.target.value)} required />
//       <input type="text" placeholder="Nom" value={lastname} onChange={e => setLastname(e.target.value)} required />
//       <input type="email" placeholder="Email professionnel" value={email} onChange={e => setEmail(e.target.value)} required />
//       <input type="password" placeholder="Mot de passe" value={password} onChange={e => setPassword(e.target.value)} required />

//       <button type="submit" disabled={loading}>
//         {loading ? 'Création...' : "Créer le compte"}
//       </button>

//       {message.content && (
//         <p style={{ color: message.type === 'error' ? 'red' : 'green' }}>{message.content}</p>
//       )}
//     </form>
//   );
// }
