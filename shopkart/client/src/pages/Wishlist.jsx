import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useApp } from '../context.jsx';
export default function Wishlist() {
  const [products, setProducts] = useState([]); const [err, setErr] = useState('');
  const { addToCart } = useApp();
  const load = () => api.get('/wishlist').then(r => setProducts(r.data)).catch(e => setErr(errMsg(e)));
  useEffect(() => { load(); }, []);
  const remove = async id => { try { await api.delete('/wishlist/' + id); load(); } catch(e) { setErr(errMsg(e)); } };
  return <><div className="section-title"><h1>♡ My Wishlist</h1><p>Save your favorites for later</p></div>
    {err && <p className="err">{err}</p>}
    {!products.length ? <div className="empty-state">Your wishlist is empty. <Link to="/">Discover products</Link></div> :
    <div className="grid">{products.map(p => <div className="card product-card" key={p._id}>
      <Link to={'/product/' + p._id}><img src={p.image} alt={p.name}/></Link><h3>{p.name}</h3><p className="price">₹{p.price}</p>
      <div className="card-actions"><button disabled={!p.stock} onClick={() => addToCart(p)}>Add to cart</button><button className="secondary" onClick={() => remove(p._id)}>Remove</button></div>
    </div>)}</div>}
  </>;
}
