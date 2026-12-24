import { FormEvent, useState } from 'react';
import { ArrowRight, Check, ChevronDown, LockKeyhole } from 'lucide-react';
import type { ProjectRequest } from '../App';

type Props = {
  projectTypes: string[];
  onSubmit: (request: ProjectRequest) => Promise<void>;
};

export default function CustomerProjectForm({ projectTypes, onSubmit }: Props) {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [projectType, setProjectType] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const digits = mobile.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setError('Please enter a valid mobile number (10–15 digits).');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await onSubmit({ name: name.trim(), mobile: mobile.trim(), projectType, details: details.trim() });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'We could not send your enquiry. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="form-card" aria-labelledby="form-title">
      <div className="card-topline"><span className="card-step">01 <span>/ 01</span></span><span className="card-time">TAKES LESS THAN A MINUTE</span></div>
      <h2 id="form-title">Tell us about it<span className="heading-period">.</span></h2>
      <p className="form-intro">Share a little about yourself and what you’d like to build.</p>

      <form onSubmit={handleSubmit}>
        <div className="field-row">
          <label className="field">
            <span>Your name <b>*</b></span>
            <input autoComplete="name" name="name" placeholder="e.g. Alex Morgan" value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <label className="field">
            <span>Mobile number <b>*</b></span>
            <input autoComplete="tel" name="mobile" type="tel" inputMode="tel" placeholder="+91 98765 43210" value={mobile} onChange={(event) => setMobile(event.target.value)} required aria-describedby={error ? 'mobile-error' : undefined} />
          </label>
        </div>

        <label className="field">
          <span>What are you looking to build? <b>*</b></span>
          <div className="select-wrap">
            <select name="projectType" value={projectType} onChange={(event) => setProjectType(event.target.value)} required>
              <option value="" disabled>Select a project type</option>
              {projectTypes.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
            <ChevronDown size={17} aria-hidden="true" />
          </div>
        </label>

        <label className="field details-field">
          <span>Project details <small>Optional</small></span>
          <textarea name="details" placeholder="A few words about your idea, goals, or timeline…" value={details} onChange={(event) => setDetails(event.target.value)} rows={4} maxLength={500} />
          <span className="character-count">{details.length}/500</span>
        </label>

        {error && <p className="form-error" id="mobile-error" role="alert">{error}</p>}

        <button className="submit-button" type="submit" disabled={isSubmitting}>
          <span>{isSubmitting ? 'Sending enquiry…' : 'Send project enquiry'}</span><span className="button-icon"><ArrowRight size={18} /></span>
        </button>
        <p className="privacy-note"><LockKeyhole size={13} /> Your details stay private. We’ll only use them to get in touch.</p>
      </form>

      <div className="form-footnote"><span className="footnote-check"><Check size={12} /></span> No commitment. Just a conversation.</div>
    </section>
  );
}
