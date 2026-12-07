import { createContext, useContext, useEffect, useState } from 'react';

const Ctx = createContext();
export const useApp = () => useContext(Ctx);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

export function AppProvider({ children }) {
  const [user, setUser] = useState(load('user', null));
  const [cart, setCart] = useState(load('cart', []));

  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);

  const login = ({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    setUser(user);
  };
  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };
  const addToCart = (p, qty = 1) =>
    setCart((c) => {
      const f = c.find((i) => i._id === p._id);
      if (f) return c.map((i) => (i._id === p._id ? { ...i, qty: Math.min(i.qty + qty, p.stock) } : i));
      return [...c, { _id: p._id, name: p.name, price: p.price, image: p.image, stock: p.stock, qty }];
    });
  const setQty = (id, qty) =>
    setCart((c) => c.map((i) => (i._id === id ? { ...i, qty: Math.max(1, Math.min(qty, i.stock)) } : i)));
  const removeFromCart = (id) => setCart((c) => c.filter((i) => i._id !== id));
  const clearCart = () => setCart([]);
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const count = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <Ctx.Provider value={{ user, login, logout, cart, addToCart, setQty, removeFromCart, clearCart, total, count }}>
      {children}
    </Ctx.Provider>
  );
}
