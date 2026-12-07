import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useApp } from '../context.jsx';

function Stars({ value = 0, onChange, size = 'normal' }) {
  return <span className={`stars ${size}`} aria-label={`${value} out of 5 stars`}>
    {[1,2,3,4,5].map((n) => <button type="button" key={n}
      className={`star ${n <= value ? 'filled' : ''}`} disabled={!onChange}
      onClick={() => onChange?.(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}>★</button>)}
  </span>;
}

export default function Product() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [questions,setQuestions]=useState([]); const [question,setQuestion]=useState(''); const [qaMessage,setQaMessage]=useState('');
  const [qty, setQty] = useState(1);
  const [data, setData] = useState({ summary: { average: 0, count: 0, distribution: {} }, reviews: [], page: 1, pages: 1, mine: null });
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [voiceBlob, setVoiceBlob] = useState(null);
  const [voicePreview, setVoicePreview] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const { addToCart, user } = useApp();

  const loadProduct = () => api.get('/products/' + id).then((r) => setP(r.data)).catch(() => setP(false));
  const loadReviews = (page = 1) => api.get(`/products/${id}/reviews`, { params: { page } })
    .then((r) => { setData(r.data); if (r.data.mine && !editing) { setRating(r.data.mine.rating); setTitle(r.data.mine.title); setComment(r.data.mine.comment); } })
    .catch((e) => setMessage(errMsg(e)));
  useEffect(() => { loadProduct(); loadReviews(); api.get(`/products/${id}/questions`).then(r=>setQuestions(r.data)).catch(()=>{}); if(user) api.post(`/products/${id}/view`).catch(()=>{}); }, [id,user]);

  const startVoiceRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Voice recording is not supported in this browser. Use Chrome on localhost or HTTPS.');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 5 * 1024 * 1024) { setMessage('Voice recording must be 5 MB or smaller.'); return; }
        setVoiceBlob(blob);
        setVoicePreview(URL.createObjectURL(blob));
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };
      recorderRef.current = recorder;
      recorder.start(); setRecordSeconds(0); setRecording(true); setMessage('Recording… maximum 60 seconds.');
      window.setTimeout(() => { if (recorder.state === 'recording') recorder.stop(); setRecording(false); }, 60000);
    } catch (error) { setMessage(error.message || 'Could not access microphone.'); }
  };
  const stopVoiceRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    setRecording(false);
  };
  const clearVoiceRecording = () => {
    if (voicePreview) URL.revokeObjectURL(voicePreview);
    setVoiceBlob(null); setVoicePreview('');
  };

  const submitReview = async (e) => {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      const form = new FormData();
      form.append('rating', String(rating)); form.append('title', title); form.append('comment', comment);
      if (voiceBlob) form.append('voice', voiceBlob, `voice-review.${voiceBlob.type.includes('mp4') ? 'mp4' : 'webm'}`);
      if (editing && data.mine) await api.put('/reviews/' + data.mine._id, form);
      else await api.post(`/products/${id}/reviews`, form);
      setEditing(false); setTitle(''); setComment(''); setRating(5); clearVoiceRecording();
      await loadReviews();
      setMessage('Your review has been saved.');
    } catch (e) { setMessage(errMsg(e)); }
    finally { setBusy(false); }
  };
  const deleteReview = async () => {
    if (!data.mine || !window.confirm('Delete your review?')) return;
    try { await api.delete('/reviews/' + data.mine._id); setData((d) => ({ ...d, mine: null })); setTitle(''); setComment(''); setRating(5); await loadReviews(); setMessage('Review deleted.'); }
    catch (e) { setMessage(errMsg(e)); }
  };
  const askQuestion=async e=>{e.preventDefault();try{await api.post(`/products/${id}/questions`,{question});setQuestion('');setQaMessage('Question submitted.');const r=await api.get(`/products/${id}/questions`);setQuestions(r.data);}catch(e){setQaMessage(errMsg(e));}};
  const helpful = async (reviewId) => {
    try { await api.post(`/reviews/${reviewId}/helpful`); await loadReviews(data.page); }
    catch (e) { setMessage(errMsg(e)); }
  };

  if (p === false) return <p>Product not found.</p>;
  if (!p) return <p>Loading...</p>;
  const { summary } = data;
  return <>
    <div className="detail">
      <img src={p.image} alt={p.name} />
      <div>
        <h2>{p.name}</h2>
        <div className="rating-inline"><Stars value={Math.round(summary.average)} /> <span>{summary.average.toFixed(1)} / 5 ({summary.count} {summary.count === 1 ? 'review' : 'reviews'})</span></div>
        <p className="price">₹{p.price}</p>
        <p>{p.description}</p>
        <p>Category: {p.category} | In stock: {p.stock}</p>
        <input type="number" min="1" max={p.stock} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(p.stock || 1, +e.target.value || 1)))} style={{ width: 70 }} />{' '}
        <button disabled={p.stock < 1} onClick={() => { addToCart(p, qty); alert('Added to cart'); }}>Add to cart</button>
      </div>
    </div>

    <section className="card feature-section">
      <h2>Product questions &amp; answers</h2>
      {user ? <form onSubmit={askQuestion}><input maxLength="500" value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question about this product" required/><button>Ask question</button></form> : <p>Sign in to ask a question.</p>}
      {qaMessage&&<p>{qaMessage}</p>}
      {questions.map(q=><div className="notice" key={q._id}><div><b>Q: {q.question}</b><p>{q.answer?`A: ${q.answer}`:'Awaiting an admin answer'}</p><small>Asked by {q.user?.name||'Customer'}</small></div></div>)}
    </section>
    <section className="reviews-section">
      <h2>Ratings &amp; Reviews</h2>
      <div className="review-summary">
        <div className="review-average"><strong>{summary.average.toFixed(1)}</strong><Stars value={Math.round(summary.average)} /><small>{summary.count} customer review(s)</small></div>
        <div className="rating-bars">{[5,4,3,2,1].map((n) => {
          const count = summary.distribution?.[n] || 0;
          const percent = summary.count ? count / summary.count * 100 : 0;
          return <div className="rating-bar" key={n}><span>{n} ★</span><div><i style={{ width: `${percent}%` }} /></div><small>{count}</small></div>;
        })}</div>
      </div>

      <div className="review-form-wrap">
        <h3>{editing ? 'Edit your review' : data.mine ? 'Your review' : 'Write a review'}</h3>
        {!user ? <p>Please <a href="/login">log in</a> to write a review.</p> : data.mine && !editing ? (
          <div className="card">
            <Stars value={data.mine.rating} />
            <h4>{data.mine.title || 'Your review'}</h4><p>{data.mine.comment}</p>{data.mine.audioUrl && <audio controls src={data.mine.audioUrl.startsWith('http') ? data.mine.audioUrl : `http://localhost:5000${data.mine.audioUrl}`} />}
            <button onClick={() => { setEditing(true); setRating(data.mine.rating); setTitle(data.mine.title); setComment(data.mine.comment); }}>Edit review</button>{' '}
            <button className="danger" onClick={deleteReview}>Delete review</button>
          </div>
        ) : (
          <form className="review-form" onSubmit={submitReview}>
            <label>Your rating</label><Stars value={rating} onChange={setRating} />
            <label htmlFor="review-title">Title (optional)</label>
            <input id="review-title" maxLength="100" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Summarize your experience" />
            <label htmlFor="review-comment">Your review</label>
            <textarea id="review-comment" required maxLength="1500" rows="4" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What did you like or dislike?" />
            <small>{comment.length}/1500 characters</small>
            <div className="voice-review-controls">
              <strong>Voice review (optional)</strong>
              {!recording ? <button type="button" onClick={startVoiceRecording}>🎙️ Record voice review</button> : <button type="button" className="danger" onClick={stopVoiceRecording}>Stop recording</button>}
              {voicePreview && <><audio controls src={voicePreview} /><button type="button" className="danger" onClick={clearVoiceRecording}>Remove recording</button></>}
              <small>Maximum 60 seconds and 5 MB. Your browser will ask for microphone permission.</small>
            </div>
            <div><button disabled={busy || recording}>{busy ? 'Saving...' : editing ? 'Update review' : 'Submit review'}</button>{editing && <> <button type="button" onClick={() => setEditing(false)}>Cancel</button></>}</div>
          </form>
        )}
        {message && <p className={message.toLowerCase().includes('error') ? 'err' : 'review-message'}>{message}</p>}
        {user && <small>Only one review per account is allowed. A “Verified purchase” label is shown after a delivered order containing this product.</small>}
      </div>

      <h3>Customer reviews</h3>
      {!data.reviews.length ? <p>No reviews yet. Be the first to review this product.</p> : data.reviews.map((review) => (
        <article className="review-card" key={review._id}>
          <div className="review-head"><div><Stars value={review.rating} /><strong>{review.title || `${review.rating} out of 5 stars`}</strong></div><small>{review.user?.name || 'Customer'} · {new Date(review.createdAt).toLocaleDateString()}</small></div>
          {review.verifiedPurchase && <span className="verified-badge">✓ Verified purchase</span>}
          <p>{review.comment}</p>
          {review.audioUrl && <div className="voice-review-player"><strong>Voice review</strong><audio controls preload="none" src={review.audioUrl.startsWith('http') ? review.audioUrl : `http://localhost:5000${review.audioUrl}`} /></div>}
          <button className="helpful-button" onClick={() => helpful(review._id)} disabled={!user || String(review.user?._id) === String(user?._id)}>Helpful ({review.helpfulBy?.length || 0})</button>
        </article>
      ))}
      {data.pages > 1 && <div className="pager"><button disabled={data.page <= 1} onClick={() => loadReviews(data.page - 1)}>Previous</button><span>Page {data.page} of {data.pages}</span><button disabled={data.page >= data.pages} onClick={() => loadReviews(data.page + 1)}>Next</button></div>}
    </section>
  </>;
}
