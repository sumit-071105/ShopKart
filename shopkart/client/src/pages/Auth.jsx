import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useApp } from '../context.jsx';

export default function Auth({ mode }) {
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const { login } = useApp();
  const nav = useNavigate();
  const isReg = mode === 'register';

  const submit = async () => {
    try {
      const { data } = await api.post(isReg ? '/auth/register' : '/auth/login', f);
      login(data);
      nav('/');
    } catch (e) { setErr(errMsg(e)); }
  };

  return (
    <div className="box">
      <h2>{isReg ? 'Register' : 'Login'}</h2>
      {isReg && <input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
      <input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <input type="password" placeholder="Password (min 6 chars)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      {err && <p className="err">{err}</p>}
      <button onClick={submit}>{isReg ? 'Create account' : 'Login'}</button>
      <p>
  {isReg ? 'Already have an account?' : "Don't have an account?"}
  <button
    type="button"
    onClick={() => nav(isReg ? '/login' : '/register')}
  >
    {isReg ? 'Login' : 'Register'}
  </button>
</p>
    </div>
  );
}
