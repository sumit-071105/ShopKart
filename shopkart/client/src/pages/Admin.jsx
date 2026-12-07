import { useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';

const empty = { name: '', price: '', category: '', stock: '', image: '', description: '' };

export default function Admin() {
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState('');
  const [coupons, setCoupons] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [returns,setReturns]=useState([]); const [flashSales,setFlashSales]=useState([]); const [questions,setQuestions]=useState([]); const [answers,setAnswers]=useState({});
  const [saleForm,setSaleForm]=useState({title:'',product:'',salePrice:0,startsAt:'',endsAt:''});
  const [couponForm, setCouponForm] = useState({ code: '', type: 'percent', value: 10, minOrder: 0, maxDiscount: 0 });

  const refresh = () => {
    api.get('/products', { params: { limit: 100 } }).then((r) => setProducts(r.data.products));
    api.get('/orders').then((r) => setOrders(r.data));
    api.get('/users').then((r) => setUsers(r.data));
    api.get('/coupons').then(r => setCoupons(r.data)).catch(() => {});
    api.get('/admin/analytics').then(r => setAnalytics(r.data)).catch(() => {});
    api.get('/returns').then(r=>setReturns(r.data)).catch(()=>{}); api.get('/admin/flash-sales').then(r=>setFlashSales(r.data)).catch(()=>{}); api.get('/admin/questions').then(r=>setQuestions(r.data)).catch(()=>{});
  };
  useEffect(refresh, []);

  const save = async () => {
    try {
      const body = { ...form, price: +form.price, stock: +form.stock };
      editId ? await api.put('/products/' + editId, body) : await api.post('/products', body);
      setForm(empty); setEditId(null); setErr(''); refresh();
    } catch (e) { setErr(errMsg(e)); }
  };
  const edit = (p) => { setEditId(p._id); setForm({ ...empty, ...p }); window.scrollTo(0, 0); };
  const del = async (id) => { if (confirm('Delete this product?')) { await api.delete('/products/' + id); refresh(); } };
  const setStatus = async (id, status) => { await api.put(`/orders/${id}/status`, { status }); refresh(); };

  const addCoupon = async () => { try { await api.post('/coupons', couponForm); setCouponForm({ code: '', type: 'percent', value: 10, minOrder: 0, maxDiscount: 0 }); setErr(''); refresh(); } catch(e) { setErr(errMsg(e)); } };
  const removeCoupon = async id => { try { await api.delete('/coupons/' + id); refresh(); } catch(e) { setErr(errMsg(e)); } };
  return (
    <>
      <div className="section-title"><h1>Admin Dashboard</h1><p>Manage your store, customers, promotions and analytics</p></div>
      <div className="stats">
        <div className="card">Products<br /><b>{products.length}</b></div>
        <div className="card">Orders<br /><b>{orders.length}</b></div>
        <div className="card">Users<br /><b>{users.length}</b></div>
        <div className="card">Revenue<br /><b>₹{orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0)}</b></div>
      </div>
      <div className="tabs">
        {['products', 'orders', 'users', 'coupons', 'analytics', 'returns', 'flash sales', 'questions'].map((t) => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {err && <p className="err">{err}</p>}
      {tab === 'analytics' && <><h2>Sales analytics</h2><div className="stats"><div className="card">Revenue<br/><b>₹{analytics?.revenue?.toFixed(0) || 0}</b></div><div className="card">Orders<br/><b>{analytics?.orderCount || 0}</b></div><div className="card">Average order<br/><b>₹{analytics?.averageOrder || 0}</b></div></div>
        <div className="card"><h3>Revenue by day (last 14 active days)</h3><div className="chart-bars">{(analytics?.daily || []).map(d => <div className="chart-bar" key={d.day}><div style={{height: Math.max(4, Math.round(d.amount / Math.max(1, ...analytics.daily.map(x => x.amount)) * 140)) + 'px'}} title={'₹' + d.amount}></div><small>{d.day.slice(5)}</small></div>)}</div></div>
        <div className="card"><h3>Low stock alerts</h3>{!analytics?.lowStock?.length ? <p>No low-stock products</p> : <ul>{analytics.lowStock.map(p => <li key={p._id}>{p.name} — {p.stock} left</li>)}</ul>}</div></>}
      {tab === 'questions' && <><h2>Product Q&amp;A</h2>{!questions.length?<p>No customer questions.</p>:questions.map(q=><div className="card wide" key={q._id}><b>{q.product?.name||'Product'} · {q.user?.name}</b><p>Q: {q.question}</p>{q.answer&&<p>Current answer: {q.answer}</p>}<div className="return-row"><input placeholder="Write answer" value={answers[q._id]??q.answer??''} onChange={e=>setAnswers(a=>({...a,[q._id]:e.target.value}))}/><button onClick={async()=>{try{await api.put('/questions/'+q._id+'/answer',{answer:answers[q._id]??q.answer});refresh();}catch(e){setErr(errMsg(e));}}}>Save answer</button></div></div>)}</>}
      {tab === 'returns' && <><h2>Return & refund requests</h2>{!returns.length?<p>No return requests.</p>:returns.map(rr=><div className="card wide" key={rr._id}><b>Order #{rr.order?._id?.slice(-6)} · {rr.user?.name} · {rr.status}</b><p>{rr.reason}</p><select value={rr.status} onChange={async e=>{await api.put('/returns/'+rr._id+'/status',{status:e.target.value});refresh();}}><option>Approved</option><option>Rejected</option><option>Refunded</option></select></div>)}</>}
      {tab === 'flash sales' && <><h2>Flash sale manager</h2><div className="form"><input placeholder="Sale title" value={saleForm.title} onChange={e=>setSaleForm({...saleForm,title:e.target.value})}/><select value={saleForm.product} onChange={e=>setSaleForm({...saleForm,product:e.target.value})}><option value="">Select product</option>{products.map(p=><option value={p._id} key={p._id}>{p.name} (₹{p.price})</option>)}</select><input type="number" placeholder="Sale price" value={saleForm.salePrice} onChange={e=>setSaleForm({...saleForm,salePrice:Number(e.target.value)})}/><label>Starts</label><input type="datetime-local" value={saleForm.startsAt} onChange={e=>setSaleForm({...saleForm,startsAt:e.target.value})}/><label>Ends</label><input type="datetime-local" value={saleForm.endsAt} onChange={e=>setSaleForm({...saleForm,endsAt:e.target.value})}/><button onClick={async()=>{try{await api.post('/admin/flash-sales',saleForm);setSaleForm({title:'',product:'',salePrice:0,startsAt:'',endsAt:''});refresh();}catch(e){setErr(errMsg(e));}}}>Create flash sale</button></div>{flashSales.map(fs=><div className="card wide" key={fs._id}>{fs.title} · {fs.product?.name} · ₹{fs.salePrice}<button className="danger" onClick={async()=>{await api.delete('/admin/flash-sales/'+fs._id);refresh();}}>Delete</button></div>)}</>}
      {tab === 'coupons' && <><h2>Coupon management</h2><div className="form"><input placeholder="Coupon code (e.g. SAVE10)" value={couponForm.code} onChange={e => setCouponForm({...couponForm, code:e.target.value})}/>
        <select value={couponForm.type} onChange={e => setCouponForm({...couponForm,type:e.target.value})}><option value="percent">Percentage discount</option><option value="fixed">Fixed ₹ discount</option></select>
        <label>Discount value</label><input type="number" min="1" value={couponForm.value} onChange={e => setCouponForm({...couponForm,value:Number(e.target.value)})}/>
        <label>Minimum order amount (₹)</label><input type="number" min="0" value={couponForm.minOrder} onChange={e => setCouponForm({...couponForm,minOrder:Number(e.target.value)})}/>
        <label>Maximum discount (₹, 0 = no cap)</label><input type="number" min="0" value={couponForm.maxDiscount} onChange={e => setCouponForm({...couponForm,maxDiscount:Number(e.target.value)})}/>
        <button onClick={addCoupon}>Create coupon</button></div><div className="table-scroll"><table><thead><tr><th>Code</th><th>Discount</th><th>Min. order</th><th>Used</th><th></th></tr></thead><tbody>{coupons.map(c => <tr key={c._id}><td>{c.code}</td><td>{c.type === 'percent' ? c.value + '%' : '₹' + c.value}</td><td>₹{c.minOrder}</td><td>{c.usedCount}</td><td><button className="danger" onClick={() => removeCoupon(c._id)}>Delete</button></td></tr>)}</tbody></table></div></>}
      {tab === 'products' && (
        <>
          <div className="form">
            <h3>{editId ? 'Edit product' : 'Add product'}</h3>
            {Object.keys(empty).map((k) => (
              <input key={k} placeholder={k} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
            ))}
            {err && <p className="err">{err}</p>}
            <button onClick={save}>{editId ? 'Update' : 'Add'}</button>{' '}
            {editId && <button onClick={() => { setEditId(null); setForm(empty); }}>Cancel</button>}
          </div>
          <table>
            <thead><tr><th>Name</th><th>Price</th><th>Stock</th><th>Category</th><th></th></tr></thead>
            <tbody>{products.map((p) => (
              <tr key={p._id}><td>{p.name}</td><td>₹{p.price}</td><td>{p.stock}</td><td>{p.category}</td>
                <td><button onClick={() => edit(p)}>Edit</button> <button className="danger" onClick={() => del(p._id)}>Delete</button></td></tr>
            ))}</tbody>
          </table>
        </>
      )}

      {tab === 'orders' && (
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o._id}><td>#{o._id.slice(-6)}</td><td>{o.user?.name}</td><td>₹{o.total}</td>
              <td>{new Date(o.createdAt).toLocaleDateString()}</td>
              <td><select value={o.status} onChange={(e) => setStatus(o._id, e.target.value)}>
                {['Processing', 'Shipped', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}
              </select></td></tr>
          ))}</tbody>
        </table>
      )}

      {tab === 'users' && (
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
          <tbody>{users.map((u) => <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{u.isAdmin ? 'Admin' : 'Customer'}</td></tr>)}</tbody>
        </table>
      )}
    </>
  );
}
