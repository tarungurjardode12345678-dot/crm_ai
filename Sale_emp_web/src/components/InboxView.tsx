import React, { useState } from 'react';
import { Mic, MicOff, Send, Sparkles } from 'lucide-react';

interface InboxViewProps {
  threads?: any[];
  onCreateConversation: (p: any) => Promise<any>;
  onSendMessage: (id: any, p: any) => Promise<any>;
  onUpdateThreadStatus?: (...args: any[]) => any;
  leads?: any[];
  customers?: any[];
  [key: string]: any;
}

export const InboxView: React.FC<InboxViewProps> = ({ leads = [] }) => {
  const [aiMsgs, setAiMsgs] = useState<Array<{ id: string; role: 'user' | 'ai'; text: string; time: string }>>([
    {
      id: 'welcome',
      role: 'ai',
      text: 'Hello! Main aapka Sales AI Support Assistant hoon. Aap mujhse leads, pitches, follow-ups, ya koi bhi CRM question pooch sakte hain.',
      time: 'Now',
    },
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);

  const toggleVoiceCall = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setAiMsgs((p) => [...p, { id: String(Date.now()), role: 'ai', text: 'Voice calling requires Chrome or Edge browser.', time: 'Now' }]);
      return;
    }
    if (voiceActive) {
      window.speechSynthesis?.cancel();
      setVoiceActive(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    setVoiceActive(true);
    rec.onresult = async (ev: any) => {
      const res0 = ev.results?.[0];
      const spoken = res0?.[0]?.transcript || '';
      if (spoken) setAiInput(spoken);
      if (!res0?.isFinal) return;
      setVoiceActive(false);
      if (!spoken.trim()) return;
      setAiInput('');
      const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      setAiMsgs((p) => [...p, { id: String(Date.now()), role: 'user', text: `🎤 ${spoken}`, time: now }]);
      setAiBusy(true);
      try {
        const base = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
        const res = await fetch(`${base}/api/v1/crm/ai-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: spoken, ticketTitle: 'Sales Executive AI Voice Call' }),
        });
        const data = await res.json();
        const reply = data?.reply || 'Sorry, I could not respond.';
        setAiMsgs((p) => [...p, { id: String(Date.now() + 1), role: 'ai', text: reply, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
        if (window.speechSynthesis) {
          const u = new SpeechSynthesisUtterance(reply.replace(/\*\*/g, ''));
          u.lang = 'en-IN';
          window.speechSynthesis.speak(u);
        }
      } catch {
      } finally {
        setAiBusy(false);
      }
    };
    rec.onerror = () => setVoiceActive(false);
    rec.onend = () => setVoiceActive(false);
    rec.start();
  };

  const sendAiChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiInput.trim();
    if (!q || aiBusy) return;
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setAiMsgs((p) => [...p, { id: String(Date.now()), role: 'user', text: q, time: now }]);
    setAiInput('');
    setAiBusy(true);
    const ac = new AbortController();
    const timer = window.setTimeout(() => ac.abort(), 15000);
    try {
      const base = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
      const res = await fetch(`${base}/api/v1/crm/ai-chat`, {
        method: 'POST',
        signal: ac.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, ticketTitle: 'Sales Executive AI Support', enquiriesCount: leads.length }),
      });
      const data = await res.json();
      setAiMsgs((p) => [
        ...p,
        {
          id: String(Date.now() + 1),
          role: 'ai',
          text: data?.reply || data?.message || 'AI could not respond.',
          time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch {
      setAiMsgs((p) => [
        ...p,
        {
          id: String(Date.now() + 1),
          role: 'ai',
          text: 'Connection timeout. Please try again.',
          time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      window.clearTimeout(timer);
      setAiBusy(false);
    }
  };

  return (
    <div style={{ background: '#FFFFFF', borderRadius: 18, border: '1px solid #F3E8F0', overflow: 'hidden', boxShadow: '0 10px 30px rgba(74,21,75,0.08)', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 150px)', minHeight: 520 }}>
      <div style={{ background: 'linear-gradient(135deg, #4A154B 0%, #6D1B4D 100%)', padding: '16px 22px', color: '#FFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #D4AF37' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Sparkles size={20} color="#FDE68A" />
          <div>
            <div style={{ fontSize: 16, fontWeight: 900 }}>AI Support Assistant</div>
            <div style={{ fontSize: 11.5, color: '#FDE68A' }}>Real-time Gemini AI · Sales &amp; CRM Support</div>
          </div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 99, background: 'rgba(253,230,138,0.16)', color: '#FDE68A', border: '1px solid rgba(253,230,138,0.35)' }}>● Live AI</span>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 20, background: '#FDFBFC', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {aiMsgs.map((m) => (
          <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div
              style={{
                maxWidth: '76%',
                padding: '12px 16px',
                borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                background: m.role === 'user' ? 'linear-gradient(135deg, #4A154B 0%, #6D1B4D 100%)' : '#FFFFFF',
                color: m.role === 'user' ? '#FFF' : '#2D1030',
                border: m.role === 'user' ? 'none' : '1px solid #F3E8F0',
                boxShadow: '0 4px 12px rgba(74,21,75,0.06)',
                fontSize: 13.5,
                lineHeight: 1.55,
                whiteSpace: 'pre-wrap',
              }}
            >
              <div>{m.text}</div>
              <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4, textAlign: 'right' }}>{m.time}</div>
            </div>
          </div>
        ))}
        {aiBusy && <div style={{ fontSize: 12.5, fontWeight: 700, color: '#6D1B4D' }}>✨ AI Assistant is typing...</div>}
      </div>

      <div style={{ padding: '8px 14px', background: '#FAF5F8', borderTop: '1px solid #F3E8F0', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {['Mere paas kitni leads hain?', 'Main kaun hoon?', 'Dashboard overview', 'Quote kaise bhejein?'].map((chip) => (
          <button key={chip} type="button" onClick={() => setAiInput(chip)} style={{ padding: '5px 11px', borderRadius: 99, border: '1px solid #E9D5E3', background: '#FFF', color: '#6D1B4D', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>
            ✨ {chip}
          </button>
        ))}
      </div>
      <form onSubmit={sendAiChat} style={{ padding: 14, borderTop: '1px solid #F3E8F0', background: '#FFF', display: 'flex', gap: 10 }}>
        <input
          value={aiInput}
          onChange={(e) => setAiInput(e.target.value)}
          placeholder="Ask AI anything about leads, pitches, CRM..."
          style={{ flex: 1, padding: '11px 14px', borderRadius: 10, border: '1.5px solid #E2D4DF', fontSize: 13.5, outline: 'none' }}
        />
        <button
          type="button"
          onClick={toggleVoiceCall}
          style={{ padding: '11px 16px', borderRadius: 10, border: 'none', background: voiceActive ? '#DC2626' : 'linear-gradient(135deg, #FDE68A 0%, #F59E0B 100%)', color: voiceActive ? '#FFF' : '#4A154B', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          {voiceActive ? <MicOff size={15} /> : <Mic size={15} />}
          {voiceActive ? 'Listening...' : 'Voice Call'}
        </button>
        <button
          type="submit"
          disabled={aiBusy || !aiInput.trim()}
          style={{ padding: '11px 20px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #4A154B 0%, #6D1B4D 100%)', color: '#FFF', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Send size={15} /> Send
        </button>
      </form>
    </div>
  );
};

export default InboxView;
