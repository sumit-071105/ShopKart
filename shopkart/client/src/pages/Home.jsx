import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';
import { useApp } from '../context.jsx';

export default function Home() {
  const [data, setData] = useState({ products: [], pages: 1 });
  const [cats, setCats] = useState([]);
  const [flashSales,setFlashSales]=useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [wish, setWish] = useState([]);
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const { addToCart, user } = useApp();
  useEffect(() => { if (user) api.get('/wishlist').then(r => setWish(r.data.map(p => p._id))).catch(() => {}); else setWish([]); }, [user]);
  const toggleWish = async id => { if (!user) return setMessage('Please sign in to use your wishlist'); try { if (wish.includes(id)) { await api.delete('/wishlist/' + id); setWish(w => w.filter(x => x !== id)); } else { await api.post('/wishlist/' + id); setWish(w => [...w, id]); } setMessage(''); } catch(e) { setMessage(e.response?.data?.message || e.message); } }; 

  useEffect(() => { api.get('/products/categories').then((r) => setCats(r.data)); api.get('/flash-sales').then(r=>setFlashSales(r.data)).catch(()=>{}); }, []);
  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      api.get('/products', { params: { search, category, page, sort } })
        .then((r) => setData(r.data))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [search, category, page, sort]);

  return (
    <>
      <section className="hero"><div><span className="eyebrow">THE NEW SHOPKART 3.0</span><h1>Everything you love, <em>all in one place.</em></h1><p>Discover great finds, save favorites and shop with confidence.</p><a className="hero-link" href="#catalog">Explore products →</a></div><div className="hero-art">✦<span>SHOP<br/>SMART</span>🛍️</div></section>
      {flashSales.length>0&&<section className="card feature-section"><h2>⚡ Flash sales</h2><div className="grid">{flashSales.map(s=><div className="card" key={s._id}><Link to={'/product/'+s.product?._id}><img src={s.product?.image} alt=""/><h3>{s.title}</h3><b className="price">₹{s.salePrice}</b> <del>₹{s.product?.price}</del></Link><p>Ends {new Date(s.endsAt).toLocaleString()}</p><button onClick={()=>addToCart({...s.product,price:s.salePrice})}>Add deal to cart</button></div>)}</div></section>}
      <div className="section-title" id="catalog"><h2>Discover our products</h2><p>Handpicked for your everyday needs</p></div>
      {message && <p className="err">{message}</p>}
      <div className="filters">
        <input placeholder="Search products..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Sort products" value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}>
          <option value="newest">Newest first</option><option value="priceLow">Price: low to high</option><option value="priceHigh">Price: high to low</option><option value="name">Name A–Z</option>
        </select>
      </div>
      {loading ? <p>Loading...</p> : (
        <div className="grid">
          {data.products.map((p) => (
            <div className="card product-card" key={p._id}>
              <Link to={`/product/${p._id}`}><img src={p.image} alt={p.name} loading="lazy" /></Link>
              <div className="product-category">{p.category}</div><h3>{p.name}</h3>
              <p className="price">₹{p.price}</p>
              <div className="card-actions"><button disabled={p.stock < 1} onClick={() => addToCart(p)}>{p.stock < 1 ? 'Out of stock' : 'Add to cart'}</button><button className="wish-btn" title="Wishlist" onClick={() => toggleWish(p._id)}>{wish.includes(p._id) ? '♥' : '♡'}</button></div>
            </div>
          ))}
          {!data.products.length && <p>No products found.</p>}
        </div>
      )}
      <div className="pager">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
        <span>Page {page} of {data.pages}</span>
        <button disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}
