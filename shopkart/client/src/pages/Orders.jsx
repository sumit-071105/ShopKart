import { useEffect, useState } from 'react';
import api from '../api.js';

export default function Orders() {
  const [orders, setOrders] = useState(null); const [returnMsg,setReturnMsg]=useState(''); const [reason,setReason]=useState({});
  const [cancelMsg, setCancelMsg] = useState('');
const [cancellingId, setCancellingId] = useState('');
  useEffect(() => { api.get('/orders/mine').then((r) => setOrders(r.data)); }, []);
  if (!orders) return <p>Loading...</p>;
  if (!orders.length) return <p>No orders yet.</p>;
  const requestReturn=async id=>{try{await api.post('/returns',{orderId:id,reason:reason[id]||''});setReturnMsg('Return request submitted.');}catch(e){setReturnMsg(e.response?.data?.message||e.message);}};
  const cancelOrder = async (id) => {
  if (!window.confirm('Are you sure you want to cancel this order?')) return;

  setCancellingId(id);

  try {
    const { data } = await api.put(`/orders/${id}/cancel`);

    setOrders((current) =>
      current.map((o) => o._id === id ? data : o)
    );

    setCancelMsg('Order cancelled successfully!');
  } catch (e) {
    setCancelMsg(e.response?.data?.message || 'Cancellation failed');
  } finally {
    setCancellingId('');
  }
}; return (
    <>
      <h2>My Orders</h2>
      {returnMsg&&<p>{returnMsg}</p>}
      {cancelMsg && <p>{cancelMsg}</p>}
      {orders.map((o) => (
        <div className="card wide" key={o._id}>
          <b>Order #{o._id.slice(-6)}</b> · {new Date(o.createdAt).toLocaleDateString()} · <span className="badge">{o.status}</span>
          <ul>{o.items.map((i) => <li key={i.product}>{i.name} × {i.qty} — ₹{i.price * i.qty}</li>)}</ul>
          <div className="tracking"><span className="track-step">✓ Processing</span><span className={"track-step " + (["Shipped", "Delivered"].includes(o.status) ? "done" : "")}>→ Shipped</span><span className={"track-step " + (o.status === "Delivered" ? "done" : "")}>✓ Delivered</span></div><b>Total: ₹{o.total}</b> · Payment: {o.paymentStatus} ({o.paymentId})
          {['Delivered','Shipped'].includes(o.status)&&<div className="return-row"><input placeholder="Reason for return" value={reason[o._id]||''} onChange={e=>setReason(v=>({...v,[o._id]:e.target.value}))}/><button className="secondary" onClick={()=>requestReturn(o._id)}>Request return</button></div>}
        
{o.status === 'Processing' && (
  <div className="return-row">
    <button
      type="button"
      className="secondary"
      disabled={cancellingId === o._id}
      onClick={() => cancelOrder(o._id)}
    >
      {cancellingId === o._id ? 'Cancelling...' : 'Cancel Order'}
    </button>
  </div>
)}

{o.status === 'Cancelled' && (
  <p>This order has been cancelled.</p>
)}

         </div>
      ))}
    </>
  );
}
