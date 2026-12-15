import React, { useEffect, useState } from 'react';
import { API_BASE_URL } from '../config/api';
import { 
  X, 
  SendHorizontal, 
  Building2, 
  User, 
  Mail, 
  Phone, 
  Layers, 
  Clock, 
  FileText,
  CheckCircle2
} from 'lucide-react';

export interface EnquiryPayload {
  contactPerson: string;
  companyName: string;
  email: string;
  mobile: string;
  industrySector: string;
  serviceCategory: string;
  projectTitle: string;
  requirementDescription: string;
  estimatedBudget: number;
  expectedTimeline: string;
  priorityLevel: string;
  targetTenantId?: string;
}

interface ModalsProps {
  ticketModalOpen: boolean;
  feedbackModalOpen: boolean;
  customerContext?: {
    name?: string;
    companyName?: string;
    email?: string;
    mobile?: string;
  };
  onCloseTicket: () => void;
  onCloseFeedback: () => void;
  onSubmitEnquiry: (payload: EnquiryPayload) => void;
  onSubmitFeedback: (rating: number, text: string) => void;
}

export const Modals: React.FC<ModalsProps> = ({
  ticketModalOpen,
  feedbackModalOpen,
  customerContext,
  onCloseTicket,
  onCloseFeedback,
  onSubmitEnquiry,
  onSubmitFeedback,
}) => {
  // Comprehensive Industry-Level Enquiry Form State
  const [contactPerson, setContactPerson] = useState(customerContext?.name || '');
  const [companyName, setCompanyName] = useState(customerContext?.companyName || '');
  const [email, setEmail] = useState(customerContext?.email || '');
  const [mobile, setMobile] = useState(customerContext?.mobile || '');
  const [industrySector, setIndustrySector] = useState('Information Technology (IT / SaaS)');
  const [serviceCategory, setServiceCategory] = useState('Custom Software / Web App');
  const [projectTitle, setProjectTitle] = useState('');
  const [requirementDescription, setRequirementDescription] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState(150000);
  const [expectedTimeline, setExpectedTimeline] = useState('1 to 2 Months');
  const [priorityLevel, setPriorityLevel] = useState('High');
  const [targetTenantId, setTargetTenantId] = useState('');
  const [companies, setCompanies] = useState<Array<{ _id: string; name: string; industry?: string }>>([]);

  useEffect(() => {
    const token = window.localStorage.getItem('crm_customer_token') || '';
    fetch(`${API_BASE_URL}/crm/companies`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.data)) setCompanies(j.data);
      })
      .catch(() => {});
  }, []);

  // CSAT state
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');

  const handleEnquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectTitle.trim() || !contactPerson.trim()) {
      alert('Please fill out the contact person and project requirement title.');
      return;
    }

    onSubmitEnquiry({
      contactPerson,
      companyName,
      email,
      mobile,
      industrySector,
      serviceCategory,
      projectTitle,
      requirementDescription,
      estimatedBudget: Number(estimatedBudget) || 0,
      expectedTimeline,
      priorityLevel,
      targetTenantId: targetTenantId || undefined
    });

    setProjectTitle('');
    setRequirementDescription('');
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    onSubmitFeedback(feedbackRating, feedbackText);
    setFeedbackText('');
  };

  return (
    <>
      {/* 1. INDUSTRY-LEVEL ENTERPRISE LEAD & ENQUIRY MODAL */}
      {ticketModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(28, 6, 28, 0.65)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 150,
          padding: '16px',
          boxSizing: 'border-box'
        }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            maxWidth: '720px',
            width: '100%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 24px 60px rgba(62, 16, 62, 0.35)',
            border: '1px solid #F0E4EC',
            overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              backgroundColor: '#3E103E',
              borderBottom: '2.5px solid #B58A45',
              padding: '16px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              color: '#FFFFFF'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 900, color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                    Balaji Enterprise CRM
                  </span>
                  <span style={{ fontSize: '11px', color: '#E4CFDF' }}>•</span>
                  <span style={{ fontSize: '11px', color: '#E4CFDF' }}>Direct Lead Channel</span>
                </div>
                <h3 style={{ margin: '3px 0 0', fontSize: '18px', fontWeight: 900, color: '#FFFFFF' }}>
                  Submit Formal Project Enquiry & Request Proposal
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseTicket}
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#FFFFFF',
                  width: '32px',
                  height: '32px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleEnquirySubmit} style={{ overflowY: 'auto', padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Row 1: Contact Person & Company Name */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <User size={13} color="#803160" />
                    <span>Contact Person / Decision Maker *</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Rajesh Sharma (Director)"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    required
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Building2 size={13} color="#803160" />
                    <span>Company / Organization Name *</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sharma Infotech Pvt Ltd"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Target Industry Sector & Service Required */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Building2 size={13} color="#2563EB" />
                    <span>Target Industry Vertical *</span>
                  </label>
                  <select
                    value={industrySector}
                    onChange={(e) => setIndustrySector(e.target.value)}
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none',
                      color: '#0E1828',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="Information Technology (IT / SaaS)">Information Technology (IT / SaaS)</option>
                    <option value="Manufacturing & Industrial Logistics">Manufacturing & Industrial Logistics</option>
                    <option value="Finance, Banking & Fintech">Finance, Banking & Fintech</option>
                    <option value="Retail, E-Commerce & FMCG">Retail, E-Commerce & FMCG</option>
                    <option value="Healthcare & Pharmaceuticals">Healthcare & Pharmaceuticals</option>
                    <option value="Real Estate & Infrastructure">Real Estate & Infrastructure</option>
                    <option value="Education & EdTech Solutions">Education & EdTech Solutions</option>
                    <option value="Other Enterprise Vertical">Other Enterprise Vertical</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Layers size={13} color="#7C3AED" />
                    <span>Required Service / Engagement Scope *</span>
                  </label>
                  <select
                    value={serviceCategory}
                    onChange={(e) => setServiceCategory(e.target.value)}
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none',
                      color: '#0E1828',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="Custom Software / Web App">Custom Software / Web App</option>
                    <option value="Enterprise CRM & ERP Development">Enterprise CRM & ERP Development</option>
                    <option value="Mobile Application (Android / iOS)">Mobile Application (Android / iOS)</option>
                    <option value="Cloud Migration & DevOps SLA">Cloud Migration & DevOps SLA</option>
                    <option value="Dedicated Engineering Squad SLA">Dedicated Engineering Squad SLA</option>
                    <option value="Technical Consulting & Audit">Technical Consulting & Audit</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Official Email & Phone */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Mail size={13} color="#803160" />
                    <span>Work Email Address *</span>
                  </label>
                  <input
                    type="email"
                    placeholder="rajesh@sharmainfotech.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Phone size={13} color="#16A36A" />
                    <span>Phone / Mobile Number *</span>
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98200 12345"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    required
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>

              {/* Row 3.5: Target Company */}
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  <span>Select Target Company *</span>
                </label>
                <select
                  required
                  value={targetTenantId}
                  onChange={(e) => setTargetTenantId(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.5px solid #C4B5FD', backgroundColor: '#F5F3FF', fontSize: '13px', fontWeight: 700 }}
                >
                  <option value="">Choose Company to Send Lead...</option>
                  {companies.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}{c.industry ? ` (${c.industry})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Row 4: Project Title */}
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  <FileText size={13} color="#B58A45" />
                  <span>Enquiry Title / Proposed Deliverable *</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Next-Gen Multi-Tenant Logistics Portal & Billing Pipeline"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  required
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F0E4EC',
                    borderRadius: '8px',
                    padding: '9px 12px',
                    fontSize: '12.5px',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Row 5: Detailed Scope & Specifications */}
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  <span>Detailed Requirement Specifications & Scope *</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="Detail feature requirements, team expectations, existing architecture, API integrations, and SLA standards..."
                  value={requirementDescription}
                  onChange={(e) => setRequirementDescription(e.target.value)}
                  required
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F0E4EC',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '12.5px',
                    outline: 'none',
                    resize: 'vertical'
                  }}
                />
              </div>

              {/* Row 6: Budget (₹), Target Timeline & Priority */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <span>Estimated Budget (INR ₹)</span>
                  </label>
                  <input
                    type="number"
                    value={estimatedBudget}
                    onChange={(e) => setEstimatedBudget(Number(e.target.value))}
                    step={10000}
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Clock size={13} color="#2563EB" />
                    <span>Expected Timeline</span>
                  </label>
                  <select
                    value={expectedTimeline}
                    onChange={(e) => setExpectedTimeline(e.target.value)}
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none',
                      color: '#0E1828'
                    }}
                  >
                    <option value="Urgent (Within 2 Weeks)">Urgent (Within 2 Weeks)</option>
                    <option value="1 to 2 Months">1 to 2 Months</option>
                    <option value="3 to 6 Months">3 to 6 Months</option>
                    <option value="Long Term (> 6 Months)">Long Term (&gt; 6 Months)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <span>Urgency Priority</span>
                  </label>
                  <select
                    value={priorityLevel}
                    onChange={(e) => setPriorityLevel(e.target.value)}
                    className="input-focus-glow"
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #F0E4EC',
                      borderRadius: '8px',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      outline: 'none',
                      color: '#0E1828'
                    }}
                  >
                    <option value="High">High (Immediate Account Lead)</option>
                    <option value="Urgent">Urgent (Next 24 Hrs SLA)</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="Low">Low / General Enquiry</option>
                  </select>
                </div>
              </div>

              {/* Submit Buttons */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: '1px solid #F0E4EC',
                paddingTop: '16px',
                marginTop: '6px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#16A36A', fontWeight: 700 }}>
                  <CheckCircle2 size={14} color="#16A36A" />
                  <span>Enquiry routes to Dedicated Account Director</span>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={onCloseTicket}
                    style={{
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #E2E8F0',
                      color: '#64748B',
                      padding: '9px 18px',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-hover-lift"
                    style={{
                      backgroundColor: '#803160',
                      border: 'none',
                      color: '#FFFFFF',
                      padding: '9px 22px',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 900,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 12px rgba(128, 49, 96, 0.35)'
                    }}
                  >
                    <SendHorizontal size={14} />
                    <span>Dispatch Enquiry &amp; Log Lead</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. CUSTOMER CSAT REVIEW MODAL */}
      {feedbackModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(28, 6, 28, 0.65)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 150,
          padding: '16px'
        }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '28px',
            maxWidth: '500px',
            width: '100%',
            boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#0E1828' }}>Rate Your Experience &amp; Service</h3>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748B' }}>Your feedback directly drives our sprint delivery quality</p>
              </div>
              <button
                type="button"
                onClick={onCloseFeedback}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleFeedbackSubmit}>
              <div style={{ textAlign: 'center', margin: '20px 0' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '8px' }}>
                  Select Satisfaction Rating
                </span>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFeedbackRating(star)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '32px',
                        color: star <= feedbackRating ? '#F59E0B' : '#E2E8F0',
                        transition: 'transform 0.15s ease'
                      }}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
                  Written Review / Feedback Notes *
                </label>
                <textarea
                  rows={4}
                  placeholder="Share feedback on sprint delivery timelines, communication, technical excellence, and overall satisfaction..."
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F0E4EC',
                    borderRadius: '10px',
                    padding: '12px',
                    fontSize: '12.5px',
                    outline: 'none',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={onCloseFeedback}
                  style={{
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #E2E8F0',
                    color: '#64748B',
                    padding: '9px 18px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-hover-lift"
                  style={{
                    backgroundColor: '#803160',
                    border: 'none',
                    color: '#FFFFFF',
                    padding: '9px 22px',
                    borderRadius: '8px',
                    fontSize: '12.5px',
                    fontWeight: 900,
                    cursor: 'pointer'
                  }}
                >
                  Submit Official CSAT Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
