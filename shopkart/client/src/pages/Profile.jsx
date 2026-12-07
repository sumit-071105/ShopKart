import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useApp } from '../context.jsx';
export default function Profile() {
  const { user } = useApp(); const [name, setName] = useState(user?.name || ''); const [info, setInfo] = useState('');
  const [profile, setProfile] = useState(null);
  useEffect(() => { api.get('/profile').then(r => { setProfile(r.data); setName(r.data.name); }).catch(e => setInfo(errMsg(e))); }, []);
  const save = async () => { try { const r = await api.put('/profile', { name }); setProfile(r.data); setInfo('Profile saved. Sign in again to refresh the name in the header.'); } catch(e) { setInfo(errMsg(e)); } };
  return <><div className="section-title"><h1>My Account</h1><p>Manage your details and orders</p></div>
    <div className="account-layout"><section className="card"><h2>Profile details</h2><label>Full name</label><input value={name} onChange={e => setName(e.target.value)}/>
      <label>Email address</label><input value={profile?.email || user.email} disabled/><p>Account type: <b>{user.isAdmin ? 'Administrator' : 'Customer'}</b></p>
      {info && <p>{info}</p>}<button onClick={save}>Save changes</button></section>
      <section className="card"><h2>Quick links</h2><p><Link to="/orders">📦 Track orders & order history</Link></p>
      <p><Link to="/wishlist">♡ My wishlist</Link></p><p><Link to="/cart">🛒 Shopping cart</Link></p>
      {user.isAdmin && <p><Link to="/admin">⚙️ Admin dashboard</Link></p>}</section></div></>;
}
