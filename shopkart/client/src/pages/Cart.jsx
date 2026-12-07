import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useApp } from '../context.jsx';
export default function Cart() {
  const { cart, setQty, removeFromCart, clearCart, total, user } = useApp();
  const [address, setAddress] = useState(''); const [code, setCode] = useState(''); const [coupon, setCoupon] = useState(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const nav = useNavigate();
  const items = cart.map(i => ({ product: i._id, qty: i.qty }));
  const applyCoupon = async () => { if (!user) return nav('/login'); try { const r = await api.post('/coupons/validate', { code, subtotal: total }); setCoupon(r.data); setErr(''); } catch(e) { setCoupon(null); setErr(errMsg(e)); } };
  const complete = () => { clearCart(); alert('Order placed successfully!'); nav('/orders'); };
  const demoOrder = async () => { if (!user) return nav('/login'); setBusy(true); setErr('');
    try { await api.post('/orders', { address, items, couponCode: coupon?.code }); complete(); } catch(e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const razorpay = async () => { if (!user) return nav('/login'); setBusy(true); setErr('');
    try { const { data } = await api.post('/payments/razorpay/order', { address, items, couponCode: coupon?.code });
      if (!window.Razorpay) throw new Error('Razorpay checkout could not load. Check internet connection.');
      const checkout = new window.Razorpay({ key: data.key, amount: data.amount, currency: data.currency, name: 'ShopKart', description: 'ShopKart Order', order_id: data.razorpayOrderId,
        handler: async payment => { try { await api.post('/payments/razorpay/verify', payment); complete(); } catch(e) { setErr(errMsg(e)); } finally { setBusy(false); } },
        modal: { ondismiss: () => setBusy(false) }, theme: { color: '#4f46e5' } });
      checkout.on('payment.failed', p => { setErr(p.error?.description || 'Payment failed'); setBusy(false); }); checkout.open();
    } catch(e) { setErr(errMsg(e)); setBusy(false); }
  };
  if (!cart.length) return <div className="empty-state">Your cart is empty. <Link to="/">Continue shopping</Link></div>;
  return <><div className="section-title"><h1>Your Shopping Cart</h1><p>Review your items before checkout</p></div>
    <div className="checkout-layout"><div className="card"><div className="cart-list">{cart.map(i => <div className="cart-item" key={i._id}>
      <img src={i.image} alt=""/><div><b>{i.name}</b><p>₹{i.price} each</p><div className="card-actions"><input aria-label="Quantity" type="number" min="1" max={i.stock} value={i.qty} onChange={e => { setQty(i._id, +e.target.value); setCoupon(null); }}/><button className="secondary" onClick={() => { removeFromCart(i._id); setCoupon(null); }}>Remove</button></div></div><b>₹{i.price * i.qty}</b>
    </div>)}</div></div>
    <div className="card checkout-summary"><h2>Order summary</h2><div className="summary-line"><span>Subtotal</span><b>₹{total.toFixed(2)}</b></div>
      <div className="coupon-row"><input placeholder="Coupon code" value={code} onChange={e => { setCode(e.target.value); setCoupon(null); }}/><button className="secondary" onClick={applyCoupon}>Apply</button></div>
      {coupon && <p className="success">✓ {coupon.code} applied: −₹{coupon.discount}</p>}
      <div className="summary-line total"><span>Total</span><b>₹{(total - (coupon?.discount || 0)).toFixed(2)}</b></div>
      <label>Delivery address</label><textarea rows="3" placeholder="House, street, city, PIN" value={address} onChange={e => setAddress(e.target.value)}/>
      {err && <p className="err">{err}</p>}
      <button className="full" disabled={busy || !address.trim()} onClick={demoOrder}>{busy ? 'Processing…' : 'Place demo order (no real money)'}</button>
      <button className="full secondary" disabled={busy || !address.trim()} onClick={razorpay}>Pay with Razorpay (test keys)</button>
      <small>Demo orders do not charge money. Razorpay requires your own test credentials.</small></div></div>
  </>;
}
