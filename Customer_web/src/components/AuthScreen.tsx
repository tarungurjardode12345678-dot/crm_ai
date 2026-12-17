import React, { useEffect, useState } from 'react';
import { ShieldCheck, Sparkles } from 'lucide-react';

interface AuthScreenProps {
  onLoginSuccess: (user: any, token: string) => void;
  apiBaseUrl: string;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLoginSuccess, apiBaseUrl }) => {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [portalCompanies, setPortalCompanies] = useState<Array<{_id: string; name: string}>>([]);
  const [companyId, setCompanyId] = useState('');

  // All 8 Original Fields Retained
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`${apiBaseUrl}/auth/portal-companies`)
      .then((response) => response.json())
      .then((json) => {
        if (!active || !json.success) return;
        const companies = Array.isArray(json.data) ? json.data : [];
        setPortalCompanies(companies);
        if (companies.length === 1) setCompanyId(companies[0]._id);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [apiBaseUrl]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }
    if (!companyId) {
      setErrorMessage('Please select the company workspace you want to access.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    try {
      const response = await fetch(`${apiBaseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password, companyId }),
      });

      const json = await response.json();
      if (json.success && json.token) {
        onLoginSuccess(json.user, json.token);
      } else {
        setErrorMessage(json.message || 'Invalid email or password.');
      }
    } catch {
      setErrorMessage('Connection failed. Unable to reach CRM server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setErrorMessage('Full Name, Work Email, and Password are required.');
      return;
    }
    if (!companyId) {
      setErrorMessage('Please select the company workspace for your customer account.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    try {
      const response = await fetch(`${apiBaseUrl}/auth/register-customer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim() || `${name.trim()} Corp`,
          email: email.trim().toLowerCase(),
          password,
          companyId,
          mobile: mobile.trim() || '9876543210',
          city: city.trim() || 'Indore',
          address: address.trim() || 'Corporate Headquarters',
          gstNumber: gstNumber.trim(),
        }),
      });

      const json = await response.json();
      if (json.success && json.token) {
        onLoginSuccess(json.user, json.token);
      } else {
        setErrorMessage(json.message || 'Registration failed.');
      }
    } catch {
      setErrorMessage('Connection error. Could not connect to API server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      height: '100vh',
      maxHeight: '100vh',
      overflow: 'hidden',
      backgroundColor: '#FAF7F9',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      boxSizing: 'border-box'
    }}>
      {/* 1. TOP HEADER WITH ENTRANCE ANIMATION & GOLDEN GLOW */}
      <div 
        className="auth-header-anim"
        style={{
          width: '100%',
          backgroundColor: '#3E103E',
          paddingTop: isRegisterMode ? '16px' : '36px',
          paddingBottom: isRegisterMode ? '22px' : '40px',
          paddingLeft: '20px',
          paddingRight: '20px',
          borderBottomLeftRadius: '28px',
          borderBottomRightRadius: '28px',
          borderBottom: '3px solid #B58A45',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          boxShadow: '0 8px 24px rgba(36, 8, 36, 0.35)',
          boxSizing: 'border-box',
          transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)'
        }}
      >
        {/* Golden Brand Badge with Subtle Ambient Pulse */}
        <div 
          className="gold-badge-glow"
          style={{
            backgroundColor: '#FAF5EA',
            border: '1px solid #E8D5B0',
            padding: '3px 14px',
            borderRadius: '12px',
            marginBottom: '6px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <Sparkles size={12} color="#B58A45" />
          <span style={{
            color: '#B58A45',
            fontSize: '10.5px',
            fontWeight: 900,
            letterSpacing: '0.8px',
            textTransform: 'uppercase'
          }}>
            BALAJI ENTERPRISE CRM
          </span>
        </div>

        {/* Title & Subtitle */}
        <h1 style={{
          margin: 0,
          fontSize: isRegisterMode ? '20px' : '23px',
          fontWeight: 900,
          color: '#FFFFFF',
          letterSpacing: '0.3px',
          transition: 'font-size 0.3s ease'
        }}>
          Customer Portal 360°
        </h1>
        <p style={{
          margin: '3px 0 0',
          fontSize: '11.5px',
          color: '#EAD7E5',
          maxWidth: '460px',
          lineHeight: 1.4
        }}>
          Secure Multi-Tenant Customer Self-Service & Deliverables Hub
        </p>
      </div>

      {/* 2. OVERLAPPING WHITE AUTH CARD WITH SMOOTH TRANSITION & SHADOW ELEVATION */}
      <div 
        className="auth-card-anim"
        style={{
          width: '100%',
          maxWidth: isRegisterMode ? '700px' : '440px',
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          padding: isRegisterMode ? '16px 24px 18px' : '22px 24px 22px',
          margin: isRegisterMode ? '-16px 16px 0' : '-22px 16px 0',
          border: '1px solid #F2EAEF',
          boxShadow: '0 14px 34px rgba(128, 49, 96, 0.12)',
          boxSizing: 'border-box',
          zIndex: 10,
        }}
      >
        {/* Animated Toggle Row */}
        <div style={{
          display: 'flex',
          backgroundColor: '#F5EFF3',
          padding: '3px',
          borderRadius: '10px',
          marginBottom: isRegisterMode ? '10px' : '14px',
          position: 'relative'
        }}>
          <button
            type="button"
            className="tab-toggle-pill"
            onClick={() => { setIsRegisterMode(false); setErrorMessage(''); }}
            style={{
              flex: 1,
              padding: '7px 0',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 800,
              fontSize: '12.5px',
              backgroundColor: !isRegisterMode ? '#FFFFFF' : 'transparent',
              color: !isRegisterMode ? '#803160' : '#64748B',
              boxShadow: !isRegisterMode ? '0 2px 8px rgba(128, 49, 96, 0.15)' : 'none',
              transform: !isRegisterMode ? 'scale(1.02)' : 'scale(1)'
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className="tab-toggle-pill"
            onClick={() => { setIsRegisterMode(true); setErrorMessage(''); }}
            style={{
              flex: 1,
              padding: '7px 0',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 800,
              fontSize: '12.5px',
              backgroundColor: isRegisterMode ? '#FFFFFF' : 'transparent',
              color: isRegisterMode ? '#803160' : '#64748B',
              boxShadow: isRegisterMode ? '0 2px 8px rgba(128, 49, 96, 0.15)' : 'none',
              transform: isRegisterMode ? 'scale(1.02)' : 'scale(1)'
            }}
          >
            Create Account
          </button>
        </div>

        {errorMessage && (
          <div style={{
            backgroundColor: '#FFF1F2',
            border: '1px solid #FECDD3',
            color: '#E11D48',
            padding: '6px 12px',
            borderRadius: '8px',
            fontSize: '11.5px',
            fontWeight: 600,
            marginBottom: '10px',
            textAlign: 'center',
            animation: 'fadeInUp 0.3s ease'
          }}>
            {errorMessage}
          </div>
        )}

        {/* Dynamic Form with Animated Focus States */}
        <form onSubmit={isRegisterMode ? handleRegister : handleLogin}>
          {isRegisterMode ? (
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px 12px',
              marginBottom: '12px'
            }}>
              {/* 1. Full Name */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  placeholder="Rajesh Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    padding: '7px 10px',
                    fontSize: '12px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>

              {/* 2. Company Name */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  Company Name
                </label>
                <input
                  type="text"
                  placeholder="Sharma Infotech"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    padding: '7px 10px',
                    fontSize: '12px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Public workspace picker; company secrets are never shown to customers. */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  CRM Company *
                </label>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="input-focus-glow"
                  required
                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F2EAEF', borderRadius: '7px', padding: '7px 10px', fontSize: '12px', color: '#0E1828', outline: 'none' }}
                >
                  <option value="">Select the company managing your account</option>
                  {portalCompanies.map((company) => <option key={company._id} value={company._id}>{company.name}</option>)}
                </select>
                <small style={{ display: 'block', marginTop: '3px', color: '#64748B', fontSize: '10px' }}>Choose the company that sent your quote or manages your customer account.</small>
              </div>

              {/* 3. Work Email */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  Work Email Address *
                </label>
                <input
                  type="email"
                  placeholder="customer@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    padding: '7px 10px',
                    fontSize: '12px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>

              {/* 4. Password with Eye Icon */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  Password *
                </label>
                <div 
                  className="input-focus-glow"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    paddingRight: '4px'
                  }}
                >
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      border: 'none',
                      background: 'transparent',
                      outline: 'none',
                      fontSize: '12px',
                      color: '#0E1828'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '15px',
                      padding: '1px 3px',
                      lineHeight: 1,
                      transition: 'transform 0.15s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.2)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              {/* 5. Mobile Number */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  Mobile Number
                </label>
                <input
                  type="text"
                  placeholder="+91 98200 12345"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    padding: '7px 10px',
                    fontSize: '12px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>

              {/* 6. City */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  City
                </label>
                <input
                  type="text"
                  placeholder="Indore"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    padding: '7px 10px',
                    fontSize: '12px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>

              {/* 7. Office Address */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  Office Address
                </label>
                <input
                  type="text"
                  placeholder="Lotus Business Park"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    padding: '7px 10px',
                    fontSize: '12px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>

              {/* 8. GST Number */}
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: '#334155', marginBottom: '2px' }}>
                  GST Number (Optional)
                </label>
                <input
                  type="text"
                  placeholder="27AAAAA0000A1Z5"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '7px',
                    padding: '7px 10px',
                    fontSize: '12px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>
            </div>
          ) : (
            <div style={{ marginBottom: '14px' }}>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Work Email Address *
                </label>
                <input
                  type="email"
                  placeholder="customer@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="input-focus-glow"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '8px',
                    padding: '9px 12px',
                    fontSize: '13px',
                    color: '#0E1828',
                    outline: 'none'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                  Password *
                </label>
                <div 
                  className="input-focus-glow"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: '#FAF7F9',
                    border: '1px solid #F2EAEF',
                    borderRadius: '8px',
                    paddingRight: '6px'
                  }}
                >
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    style={{
                      flex: 1,
                      padding: '9px 12px',
                      border: 'none',
                      background: 'transparent',
                      outline: 'none',
                      fontSize: '13px',
                      color: '#0E1828'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '17px',
                      padding: '2px 4px',
                      lineHeight: 1,
                      transition: 'transform 0.15s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.2)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
              <div style={{ marginTop: '10px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>CRM Company *</label>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  required
                  className="input-focus-glow"
                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F2EAEF', borderRadius: '8px', padding: '9px 12px', fontSize: '13px', color: '#0E1828', outline: 'none' }}
                >
                  <option value="">Select your company workspace</option>
                  {portalCompanies.map((company) => <option key={company._id} value={company._id}>{company.name}</option>)}
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-hover-lift"
            style={{
              width: '100%',
              backgroundColor: '#803160',
              color: '#FFFFFF',
              border: 'none',
              padding: isRegisterMode ? '9px' : '11px',
              borderRadius: '9px',
              fontSize: '13.5px',
              fontWeight: 800,
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 14px rgba(128, 49, 96, 0.28)',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Authenticating...' : (isRegisterMode ? 'Register & Enter Portal' : 'Sign In to Portal →')}
          </button>
        </form>

        {/* Security Seal */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          marginTop: isRegisterMode ? '8px' : '12px',
          paddingTop: isRegisterMode ? '6px' : '10px',
          borderTop: '1px solid #F7EDF3',
          color: '#16A36A',
          fontSize: '11px',
          fontWeight: 700
        }}>
          <ShieldCheck size={14} /> 256-Bit Encrypted Multi-Tenant Isolation
        </div>

        {/* Quick Demo Fill (Login Mode only) */}
        {!isRegisterMode && (
          <div style={{
            marginTop: '12px',
            backgroundColor: '#FAF5EA',
            border: '1px solid #E8D5B0',
            borderRadius: '10px',
            padding: '8px 12px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#B58A45', marginBottom: '4px' }}>
              Quick Demo Login:
            </div>
            <button
              type="button"
              className="btn-hover-lift"
              onClick={() => {
                setEmail('rajesh@sharmainfotech.com');
                setPassword('CustomerPassword@123');
              }}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E8D5B0',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                cursor: 'pointer',
                color: '#334155'
              }}
            >
              Fill Seeded Account: <strong>rajesh@sharmainfotech.com</strong>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
