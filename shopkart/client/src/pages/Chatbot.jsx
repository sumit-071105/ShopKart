import { useState } from 'react';
import api, { errMsg } from '../api.js';
export default function Chatbot() {
  const [messages, setMessages] = useState([{ role: 'bot', text: 'Hi! I am ShopKart AI. Ask me about products, prices or what to buy.' }]);
  const [input, setInput] = useState(''); const [busy, setBusy] = useState(false);
  const send = async e => { e.preventDefault(); if (!input.trim() || busy) return;
    const question = input.trim(); setInput(''); setMessages(m => [...m, { role: 'user', text: question }]); setBusy(true);
    try { const r = await api.post('/chat', { message: question }); setMessages(m => [...m, { role: 'bot', text: r.data.reply }]); }
    catch(e) { setMessages(m => [...m, { role: 'bot', text: errMsg(e) }]); } finally { setBusy(false); }
  };
  return <><div className="section-title"><h1>✦ ShopKart AI Assistant</h1><p>Personalized shopping guidance · Requires Gemini API key</p></div>
    <div className="chat-panel"><div className="chat-messages">{messages.map((m, i) => <div className={'chat-bubble ' + m.role} key={i}>{m.text}</div>)}{busy && <p>Thinking…</p>}</div>
      <form onSubmit={send} className="chat-form"><input placeholder="Ask about products…" value={input} onChange={e => setInput(e.target.value)}/><button disabled={busy}>Send</button></form></div></>;
}
