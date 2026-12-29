const nodemailer = require('nodemailer');

const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

async function sendOwnerAccountCreatedEmail({ recipient, owner, tenant, createdBy, initialPassword }) {
  const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
  const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const smtpHost = process.env.SMTP_HOST;
  if (!recipient) throw new Error('No notification recipient is available.');
  if (!smtpUser || !smtpPass) throw new Error('SMTP credentials are not configured.');

  const port = Number(process.env.SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    ...(smtpHost ? { host: smtpHost } : { service: 'gmail' }),
    port,
    secure: port === 465,
    auth: { user: smtpUser, pass: smtpPass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  const details = [
    ['Owner name', owner.name],
    ['Mobile number', owner.mobile || 'Not provided'],
    ['Organization', tenant.name],
    ['Workspace slug', tenant.slug],
    ['Account status', owner.accountStatus],
    ['Created at', new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(owner.createdAt || Date.now()))],
    ['Created by', createdBy?.name || 'Super Admin'],
  ];
  const text = [
    'CRM CONTROL | BUSINESS OWNER ACCESS',
    `Your ${tenant.name} workspace is ready`,
    `Hello ${owner.name}, your Business Owner account has been created and approved.`,
    '',
    'SIGN-IN DETAILS',
    `Email address: ${owner.email}`,
    `Initial password: ${initialPassword}`,
    '',
    'WORKSPACE INFORMATION',
    ...details.map(([label, value]) => `${label}: ${value}`),
    '',
    `Need help? Reply to this email to contact ${createdBy?.name || 'the Super Admin'} (${createdBy?.email || smtpUser}).`,
    '',
    'Automated account notification from CRM Control.',
  ].join('\n');
  const rows = details.map(([label, value], index) => `<tr><td class="detail-label" style="width:38%;padding:13px 16px;border-bottom:1px solid #edf0f6;color:#64708a;font-size:13px;line-height:19px;vertical-align:top;${index === details.length - 1 ? 'border-bottom:0;' : ''}">${escapeHtml(label)}</td><td class="detail-value" style="padding:13px 16px;border-bottom:1px solid #edf0f6;color:#202641;font-size:13px;line-height:19px;font-weight:600;text-align:right;overflow-wrap:anywhere;vertical-align:top;${index === details.length - 1 ? 'border-bottom:0;' : ''}">${escapeHtml(value)}</td></tr>`).join('');
  const adminName = escapeHtml(createdBy?.name || 'the Super Admin');
  const adminEmail = escapeHtml(createdBy?.email || smtpUser);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Your CRM workspace is ready</title><style>body{margin:0!important;padding:0!important}.email-shell{width:100%;max-width:620px}@media screen and (max-width:600px){.outer-pad{padding:12px 8px!important}.email-pad{padding:22px 18px!important}.brand-pad{padding:20px 18px!important}.detail-label,.detail-value{padding:11px 10px!important;font-size:12px!important}.email-title{font-size:23px!important;line-height:29px!important}}</style></head><body style="margin:0;padding:0;background:#f2f4f9;font-family:Arial,Helvetica,sans-serif;color:#202641"><div style="display:none;max-height:0;overflow:hidden;opacity:0">Your Business Owner account for ${escapeHtml(tenant.name)} is approved and ready to use.</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f2f4f9"><tr><td class="outer-pad" align="center" style="padding:32px 14px"><table class="email-shell" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background:#ffffff;border:1px solid #e3e7f0;border-radius:16px;overflow:hidden"><tr><td class="brand-pad" style="padding:25px 32px;background-color:#191d3e;background-image:linear-gradient(120deg,#191d3e,#37328a);border-bottom:3px solid #e7c778"><div style="font-size:12px;line-height:17px;font-weight:700;letter-spacing:1.7px;color:#f0d17f">CRM CONTROL</div><div style="margin-top:5px;font-size:11px;line-height:16px;color:#cbd0e4;letter-spacing:1px">BUSINESS OWNER ACCESS</div></td></tr><tr><td class="email-pad" style="padding:32px"><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding:7px 12px;border-radius:20px;background:#e9f8f1;color:#16805f;font-size:11px;line-height:15px;font-weight:700;letter-spacing:.4px">ACCOUNT APPROVED</td></tr></table><h1 class="email-title" style="margin:17px 0 9px;color:#202641;font-size:27px;line-height:34px;letter-spacing:-.5px">Your workspace is ready</h1><p style="margin:0;color:#65718a;font-size:15px;line-height:24px">Hello ${escapeHtml(owner.name)}, your Business Owner account for <strong style="color:#30346f">${escapeHtml(tenant.name)}</strong> has been created. Use these credentials to sign in.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;border:1px solid #e3e6f3;border-radius:12px;background:#f8f8ff"><tr><td style="padding:17px 18px 12px;color:#5750b5;font-size:11px;line-height:16px;font-weight:700;letter-spacing:1px">YOUR SIGN-IN DETAILS</td></tr><tr><td style="padding:6px 18px 5px;color:#64708a;font-size:12px;line-height:18px">Email address</td></tr><tr><td style="padding:0 18px 13px;color:#202641;font-size:15px;line-height:21px;font-weight:700;overflow-wrap:anywhere">${escapeHtml(owner.email)}</td></tr><tr><td style="padding:0 18px 5px;color:#64708a;font-size:12px;line-height:18px">Initial password</td></tr><tr><td style="padding:0 18px 19px;color:#202641;font-family:Consolas,Monaco,monospace;font-size:14px;line-height:21px;font-weight:700;overflow-wrap:anywhere">${escapeHtml(initialPassword)}</td></tr></table><div style="margin-top:23px;color:#64708a;font-size:11px;line-height:16px;font-weight:700;letter-spacing:1px">WORKSPACE INFORMATION</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:9px;border:1px solid #e8ebf2;border-radius:10px;background:#ffffff">${rows}</table><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:23px"><tr><td style="padding:15px 16px;border-left:3px solid #e7c778;background:#fbfaf6;color:#65718a;font-size:13px;line-height:20px">Need help? Reply to this email to contact <strong style="color:#202641">${adminName}</strong> at <a href="mailto:${adminEmail}" style="color:#5146b5;text-decoration:none;font-weight:600">${adminEmail}</a>.</td></tr></table></td></tr><tr><td style="padding:18px 24px;background:#f8f9fc;border-top:1px solid #edf0f5;color:#8a92a6;font-size:11px;line-height:17px;text-align:center">Automated account notification from CRM Control.<br>&copy; CRM Control</td></tr></table></td></tr></table></body></html>`;
  const delivery = await transporter.sendMail({
    from: { name: `CRM Platform${createdBy?.name ? ` - ${createdBy.name}` : ''}`, address: smtpUser },
    replyTo: createdBy?.email || smtpUser,
    to: recipient,
    envelope: { from: smtpUser, to: [recipient] },
    subject: `Your ${tenant.name} CRM workspace is ready`,
    text,
    html,
  });
  const accepted = Array.isArray(delivery.accepted)
    && delivery.accepted.some((address) => String(address).toLowerCase() === String(recipient).toLowerCase());
  if (!accepted) {
    const reason = delivery.rejected?.length ? String(delivery.rejected[0]) : 'recipient was not accepted';
    throw new Error(`SMTP did not accept the owner email recipient (${reason}).`);
  }
  return { acceptedBySmtp: true, messageId: delivery.messageId };
}

module.exports = { sendOwnerAccountCreatedEmail };
