import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';

export default function ShopFeatures() {
  const [recent,setRecent]=useState([]), [recommended,setRecommended]=useState([]), [points,setPoints]=useState({points:0,lifetimePoints:0});
  const [notices,setNotices]=useState([]), [returns,setReturns]=useState([]), [pincode,setPincode]=useState(''), [delivery,setDelivery]=useState(null), [error,setError]=useState('');
  const [compare,setCompare]=useState([]); const [redeem,setRedeem]=useState(100); const [rewardMessage,setRewardMessage]=useState('');
  const load=()=>Promise.all([
    api.get('/products/recently-viewed').then(r=>setRecent(r.data)).catch(()=>{}),
    api.get('/products/recommended').then(r=>setRecommended(r.data)).catch(()=>{}),
    api.get('/loyalty').then(r=>setPoints(r.data)).catch(()=>{}),
    api.get('/notifications').then(r=>setNotices(r.data)).catch(()=>{}),
    api.get('/returns/mine').then(r=>setReturns(r.data)).catch(()=>{})
  ]);
  useEffect(()=>{setCompare(JSON.parse(localStorage.getItem('shopkart_compare')||'[]'));load();},[]);
  const toggleCompare=p=>setCompare(old=>{const next=old.some(x=>x._id===p._id)?old.filter(x=>x._id!==p._id):old.length<4?[...old,p]:old;localStorage.setItem('shopkart_compare',JSON.stringify(next));return next;});
  const checkPin=async e=>{e.preventDefault();setError('');try{const r=await api.post('/delivery/check',{pincode});setDelivery(r.data);}catch(e){setError(errMsg(e));}};
  const markRead=async id=>{await api.put('/notifications/'+id+'/read');setNotices(n=>n.map(x=>x._id===id?{...x,read:true}:x));};
  return <><div className="section-title"><h1>ShopKart Smart Shopping</h1><p>Compare, discover, earn rewards and manage your shopping activity.</p></div>
    <section className="card feature-section"><h2>⚖️ Product comparison</h2><p>Select up to four products from recently viewed or recommended products.</p>
      <div className="feature-grid">{[...recent,...recommended].filter((p,i,a)=>a.findIndex(x=>x._id===p._id)===i).map(p=><label className="feature-product" key={p._id}><input type="checkbox" checked={compare.some(x=>x._id===p._id)} onChange={()=>toggleCompare(p)}/><img src={p.image} alt=""/><b>{p.name}</b><span>₹{p.price}</span><Link to={'/product/'+p._id}>Details</Link></label>)}</div>
      {compare.length>0&&<><button className="secondary" onClick={()=>{setCompare([]);localStorage.removeItem('shopkart_compare');}}>Clear comparison</button><div className="table-scroll"><table><thead><tr><th>Specification</th>{compare.map(p=><th key={p._id}>{p.name}</th>)}</tr></thead><tbody><tr><td>Price</td>{compare.map(p=><td key={p._id}>₹{p.price}</td>)}</tr><tr><td>Category</td>{compare.map(p=><td key={p._id}>{p.category}</td>)}</tr><tr><td>Stock</td>{compare.map(p=><td key={p._id}>{p.stock}</td>)}</tr><tr><td>Rating</td>{compare.map(p=><td key={p._id}>Open details for customer rating</td>)}</tr></tbody></table></div></>}
    </section>
    <div className="feature-grid-two">
      <section className="card feature-section"><h2>🎁 Reward points</h2><div className="feature-number">{points.points||0}</div><p>Available points · 100 points = ₹100 demo reward value</p><p>Lifetime earned: {points.lifetimePoints||0}</p><form onSubmit={async e=>{e.preventDefault();try{const r=await api.post('/loyalty/redeem',{points:Number(redeem)});setPoints(p=>({...p,points:r.data.points}));setRewardMessage(`Redeemed ${r.data.redeemed} points (₹${r.data.discount} demo value).`);}catch(e){setRewardMessage(errMsg(e));}}}><input type="number" min="100" step="100" value={redeem} onChange={e=>setRedeem(e.target.value)}/><button>Redeem points</button></form>{rewardMessage&&<p>{rewardMessage}</p>}<p className="muted">Points are earned at 1 point per ₹100 order value. Redemption is a demo wallet balance; it is not cash.</p></section>
      <section className="card feature-section"><h2>📍 Delivery PIN checker</h2><form onSubmit={checkPin}><input inputMode="numeric" maxLength="6" placeholder="6-digit Indian PIN code" value={pincode} onChange={e=>setPincode(e.target.value)}/><button>Check delivery</button></form>{delivery&&<p className="success">Available for {delivery.pincode}. Demo estimate: {delivery.estimatedDays}. {delivery.message}</p>}{error&&<p className="err">{error}</p>}</section>
    </div>
    <section className="card feature-section"><h2>🔔 Notification centre</h2>{!notices.length?<p>No notifications yet. Order updates will appear here.</p>:notices.map(n=><div className={'notice '+(n.read?'read':'')} key={n._id}><div><b>{n.title}</b><p>{n.message}</p><small>{new Date(n.createdAt).toLocaleString()}</small></div>{!n.read&&<button className="secondary" onClick={()=>markRead(n._id)}>Mark read</button>}</div>)}</section>
    <section className="card feature-section"><h2>↩️ Returns & refunds</h2><p>Eligible shipped or delivered orders can be submitted for a return request.</p>{returns.length?returns.map(r=><div className="notice" key={r._id}><div><b>Order #{r.order?._id?.slice(-6)||'—'} · {r.status}</b><p>{r.reason}</p></div></div>):<p>No return requests yet. Open <Link to="/orders">My Orders</Link> to request a return.</p>}</section>
    <section className="feature-section"><h2>✨ Recently viewed</h2><div className="grid">{recent.map(p=><div className="card" key={p._id}><Link to={'/product/'+p._id}><img src={p.image} alt=""/><h3>{p.name}</h3></Link><b>₹{p.price}</b></div>)}</div></section>
    <section className="feature-section"><h2>For you · Smart recommendations</h2><div className="grid">{recommended.map(p=><div className="card" key={p._id}><Link to={'/product/'+p._id}><img src={p.image} alt=""/><h3>{p.name}</h3></Link><b>₹{p.price}</b></div>)}</div></section>
  </>;
}
