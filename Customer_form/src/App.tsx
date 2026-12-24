import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, CheckCircle2, Layers3, Sparkles } from 'lucide-react';
import CustomerProjectForm from './components/CustomerProjectForm';
import { API_BASE_URL, PUBLIC_TENANT_SLUG } from './config';

export type ProjectRequest = {
  name: string;
  mobile: string;
  projectType: string;
  details: string;
  leadId?: string;
};

const projectTypes = [
  'Website',
  'Mobile application',
  'Business software',
  'E-commerce store',
  'Something else',
];

export default function App() {
  const [submitted, setSubmitted] = useState<ProjectRequest | null>(null);

  const handleSubmit = async (request: ProjectRequest) => {
    const response = await fetch(`${API_BASE_URL}/public/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...request, tenantSlug: PUBLIC_TENANT_SLUG }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.message || 'We could not send your enquiry. Please try again.');
    setSubmitted({ ...request, leadId: result.data?.leadId });
  };

  const startAgain = () => {
    setSubmitted(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Appsica Technology home">
          <span className="brand-mark"><Layers3 size={18} strokeWidth={2.3} /></span>
          <span style={{ background: 'linear-gradient(135deg, #4F46E5, #EC4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontWeight: 900 }}>Appsica Technology</span>
        </a>
        <div className="topbar-note"><span className="status-dot" /> Taking on new projects</div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="eyebrow" style={{ color: '#4F46E5', fontWeight: 800 }}><Sparkles size={14} /> APPSICA TECHNOLOGY • YOUR IDEA, IN GOOD COMPANY</div>
          <h1>Let’s build<br /><span>your next idea.</span></h1>
          <p className="hero-description">Have an idea in mind? Tell us a little about it. We’ll help you turn it into something real.</p>
          <div className="trust-note"><span className="avatar-stack"><i>J</i><i>M</i><i>A</i></span><span>Good ideas deserve <strong>great execution.</strong></span></div>
          <div className="hero-aside"><span className="aside-line" /> A LITTLE FORM. A BIG FIRST STEP.</div>
        </div>

        <div className="form-wrap" id="project-form">
          {submitted ? (
            <SuccessCard request={submitted} onStartAgain={startAgain} />
          ) : (
            <CustomerProjectForm projectTypes={projectTypes} onSubmit={handleSubmit} />
          )}
        </div>
      </section>

      <footer className="footer">
        <span>© {new Date().getFullYear()} Appsica Technology</span>
        <span className="footer-center"><span className="footer-dot" /> Your next project starts with a hello.</span>
        <a href="#project-form">Back to form <ArrowUpRight size={14} /></a>
      </footer>
    </main>
  );
}

function SuccessCard({ request, onStartAgain }: { request: ProjectRequest; onStartAgain: () => void }) {
  return (
    <section className="success-card" aria-live="polite">
      <div className="success-icon"><Check size={28} strokeWidth={2.5} /></div>
      <div className="eyebrow success-eyebrow"><CheckCircle2 size={14} /> MESSAGE RECEIVED</div>
      <h2>Thanks, {request.name.split(' ')[0]}.</h2>
      <p className="success-copy">Your idea is in good hands. Our team will reach out to you soon to talk through the details.</p>
      <div className="request-summary">
        <span className="summary-label">YOUR PROJECT</span>
        <strong>{request.projectType}</strong>
        {request.leadId && <span>Reference: {request.leadId}</span>}
        <span>{request.details || 'We’ll learn more when we speak.'}</span>
      </div>
      <button className="text-button" onClick={onStartAgain}>Send another idea <ArrowRight size={16} /></button>
    </section>
  );
}

