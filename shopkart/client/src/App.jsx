import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useApp } from './context.jsx';
import Home from './pages/Home.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import Auth from './pages/Auth.jsx';
import Orders from './pages/Orders.jsx';
import Admin from './pages/Admin.jsx';
import Wishlist from './pages/Wishlist.jsx';
import Profile from './pages/Profile.jsx';
import Chatbot from './pages/Chatbot.jsx';
import ShopFeatures from './pages/ShopFeatures.jsx';

function Protected({ children, adminOnly }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" />;
  if (adminOnly && !user.isAdmin) return <Navigate to="/profile" />;
  return children;
}
export default function App() {
  const { user, logout, count } = useApp();
  const nav = useNavigate();
  return <>
    <div className="top-strip">Shop smarter, every day · Welcome to ShopKart 3.0</div>
    <header className="nav">
      <Link to="/" className="brand"><img src="/assets/shopkart-logo.svg" alt="ShopKart" /></Link>
      <nav>
        <Link to="/">Shop</Link><Link to="/wishlist">♡ Wishlist</Link><Link to="/cart">🛒 Cart ({count})</Link>
        <Link to="/chat">✦ AI Help</Link>{user && <Link to="/features">More features</Link>}
        {user && <Link to="/profile">My Account</Link>}
        {user?.isAdmin && <Link to="/admin">Admin Panel</Link>}
        {user ? <button className="nav-btn" onClick={() => { logout(); nav('/'); }}>Logout</button> : <Link to="/login">Sign in</Link>}
      </nav>
    </header>
    <main className="container"><Routes>
      <Route path="/" element={<Home />} />
      <Route path="/product/:id" element={<Product />} />
      <Route path="/cart" element={<Cart />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route path="/orders" element={<Protected><Orders /></Protected>} />
      <Route path="/profile" element={<Protected><Profile /></Protected>} />
      <Route path="/wishlist" element={<Protected><Wishlist /></Protected>} />
      <Route path="/admin" element={<Protected adminOnly><Admin /></Protected>} />
      <Route path="/chat" element={<Chatbot />} />
      <Route path="/features" element={<Protected><ShopFeatures /></Protected>} />
      <Route path="*" element={<p>Page not found. <Link to="/">Back to shop</Link></p>} />
    </Routes></main>
    <footer className="footer">© {new Date().getFullYear()} ShopKart · Your everyday shopping destination · College demo project</footer>
  </>;
}
