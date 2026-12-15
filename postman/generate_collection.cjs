// Build an importable Postman collection directly from the Express route files.
// Run from repository root: node postman/generate_collection.cjs
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const output = path.join(__dirname, 'CRM_AI_Postman_Collection.json');
const definitions = [
  ['Authentication', 'backend/src/routes/authRoutes.js', '/auth', 'shared'],
  ['Customer CRM', 'backend/src/routes/customerRoutes.js', '/customers', 'staff'],
  ['CRM Operations', 'backend/src/routes/crmRoutes.js', '/crm', 'shared'],
  ['Sales Employee', 'backend/src/routes/salesRoutes.js', '/sales', 'sales'],
  ['Sales Manager', 'backend/src/routes/salesManagerRoutes.js', '/sales-manager', 'manager'],
  ['Business Admin', 'backend/src/routes/businessAdminRoutes.js', '/business-admin', 'admin'],
  ['Business Owner', 'backend/src/routes/businessOwnerRoutes.js', '/business-owner', 'owner'],
];

const exampleBodies = {
  'register-tenant': { tenantName: 'Acme Demo Pvt Ltd', slug: 'acme-demo', adminName: 'Aarav Sharma', email: 'admin+{{runId}}@example.com', password: 'ChangeMe123!', mobile: '9876543210' },
  'register-customer': { name: 'Riya Customer', companyName: 'Riya Demo Co', email: 'customer+{{runId}}@example.com', password: 'ChangeMe123!', mobile: '9876500001', city: 'Pune', address: '10 Demo Road, Pune 411001', gstNumber: '27ABCDE1234F1Z5' },
  'register-sales': { name: 'Sam Sales', email: 'sales+{{runId}}@example.com', password: 'ChangeMe123!', mobile: '9876500002', role: 'Sales Executive', companyMasterKey: '{{companyMasterKey}}', managerSecretKey: '{{managerSecretKey}}', designation: 'Sales Executive', department: 'Sales', monthlySalesTarget: 100000 },
  login: { email: '{{loginEmail}}', password: '{{loginPassword}}', companyMasterKey: '{{companyMasterKey}}' },
  'public-lead': { customerName: 'Test Lead', companyName: 'Example Co', email: 'lead+{{runId}}@example.com', phone: '9876500003', requirementDescription: 'Testing lead intake from Postman' },
  companies: null,
  dashboard: null,
  'account-status': null,
  me: null,
  'seed-demo': {},
  leads: { customerName: 'Test Lead', companyName: 'Example Co', phone: '9876500003', email: 'lead+{{runId}}@example.com', source: 'Website', productInterested: 'CRM Suite', estimatedValue: 120000, requirementDescription: 'Postman test lead' },
  'bulk-action': { leadIds: ['{{leadId}}'], lifecycleStage: 'Qualified', priority: 'High' },
  notes: { action: 'add', content: 'Added from Postman test', isInternal: true, isPinned: false },
  'convert-deal': { dealName: 'Postman test deal', dealValue: 120000, expectedClosingDate: '2027-01-30', stage: 'Qualification' },
  flag: { action: 'reassign', reason: 'Postman test reassignment' },
  interaction: { note: 'Postman test interaction', segment: 'SMB', city: 'Pune' },
  conversations: { customerName: 'Demo Contact', companyName: 'Example Co', phone: '9876500003', email: 'contact@example.com', platform: 'WhatsApp Business', initialMessage: 'Hello from Postman' },
  messages: { action: 'reply', text: 'Postman test reply', isInternalNote: false },
  deals: { dealName: 'Postman test deal', customerName: 'Demo Contact', companyName: 'Example Co', productService: 'CRM SaaS', dealValue: 120000, stage: 'New Opportunity', expectedClosingDate: '2027-01-30' },
  stage: { stage: 'Qualification', dealValue: 120000, note: 'Postman test stage update' },
  quotations: { customerName: 'Demo Contact', title: 'Postman test quotation', items: [{ description: 'CRM subscription', quantity: 1, unitPrice: 50000 }], subtotal: 50000, taxAmount: 9000, totalAmount: 59000, submitForApproval: true },
  action: { action: 'submit', notes: 'Postman test action' },
  tasks: { title: 'Postman test task', description: 'Verify task API', taskType: 'Customer Call', priority: 'Medium', dueDate: '2027-01-30', customerName: 'Demo Contact' },
  followups: { customerName: 'Demo Contact', phone: '9876500003', followUpDate: '2027-01-30', followUpTime: '11:00 AM', followUpType: 'Phone Call', note: 'Postman test follow-up' },
  meetings: { title: 'Postman test meeting', customerName: 'Demo Contact', meetingType: 'Sales Discussion', date: '2027-01-30', startTime: '11:00 AM', endTime: '11:45 AM', location: 'Google Meet', agenda: 'API test' },
  calls: { customerName: 'Demo Contact', phone: '9876500003', direction: 'Outbound', duration: 60, outcome: 'Connected', notes: 'Postman test call' },
  profile: { name: 'Sam Sales Updated', mobile: '9876500002', availabilityStatus: 'Available' },
  'change-password': { currentPassword: '{{loginPassword}}', newPassword: 'ChangeMe456!' },
  'ai-assist': { mode: 'summary', leadId: '{{leadId}}' },
  'account-requests': null,
  assign: { leadIds: ['{{leadId}}'], managerId: '{{managerId}}' },
  targets: { employeeId: '{{employeeId}}', monthlySalesTarget: 150000 },
  announcements: { title: 'Postman test', message: 'Test announcement', audience: 'All' },
  employees: { name: 'New Employee', email: 'employee+{{runId}}@example.com', password: 'ChangeMe123!', role: 'Sales Executive', department: 'Sales' },
  users: { name: 'New Staff', email: 'staff+{{runId}}@example.com', password: 'ChangeMe123!', role: 'Sales Executive', department: 'Sales', designation: 'Executive' },
  org: { kind: 'departments', payload: { name: 'Postman Test Department', code: 'PTD' } },
  config: { companyProfile: { industry: 'Technology' }, slaRules: {}, dashboardAccess: {} },
  admins: { name: 'New Admin', email: 'admin2+{{runId}}@example.com', password: 'ChangeMe123!', mobile: '9876500004', department: 'Administration', role: 'Admin' },
  password: { password: 'ResetMe789!' },
  company: { industry: 'Technology', city: 'Pune', country: 'India' },
  'sales-records': { recordType: 'deal', dealName: 'Owner test deal', customerName: 'Demo Contact', dealValue: 10000 },
  opportunities: { title: 'Postman opportunity', productInterestedIn: 'CRM Suite', budget: 120000, priority: 'High', stage: 'New', expectedTimeline: 'Q1 2027' },
  payments: { customerId: '{{customerId}}', invoiceId: '{{invoiceId}}', amount: 1000, paymentMode: 'Bank Transfer', transactionId: 'POSTMAN-{{runId}}', referenceNumber: 'PM-REF-001' },
  verify: { status: 'Verified', verificationNotes: 'Postman verification test' },
  projects: { name: 'Postman Demo Project', customerId: '{{customerId}}', description: 'Project created by Postman', status: 'In Progress', startDate: '2026-12-14', dueDate: '2027-01-30' },
  approve: { isApproved: true, feedback: 'Postman approval test' },
  review: { decision: 'Approved', comment: 'Postman review test', notes: 'Reviewed from Postman' },
  'change-request': { title: 'Postman change request', description: 'Test requested project change', priority: 'Medium' },
  tickets: { subject: 'Postman support request', title: 'Postman support request', description: 'Testing ticket creation', customerId: '{{customerId}}', priority: 'Medium', category: 'General' },
  reply: { message: 'Postman test reply', isInternalNote: false },
  documents: { title: 'Postman test document', customerId: '{{customerId}}', documentType: 'Other', fileUrl: 'https://example.com/test.pdf' },
  contracts: { title: 'Postman test contract', customerId: '{{customerId}}', contractType: 'Service Agreement', description: 'Test contract' },
  feedback: { serviceRating: 5, productRating: 5, projectRating: 5, overallRating: 5, writtenFeedback: 'Postman test feedback' },
  settings: { communicationPreferences: { email: true, whatsapp: false }, portalSecuritySettings: {} },
  respond: { action: 'accept', reason: 'Postman test response', signedByName: 'Riya Customer', signedByMobile: '9876500001' },
};

function makePath(prefix, route) {
  let result = `${prefix}${route === '/' ? '' : route}`;
  const resourceIds = { leads: 'leadId', deals: 'dealId', customers: 'customerId', quotations: 'quotationId', payments: 'paymentId', projects: 'projectId', tickets: 'ticketId', meetings: 'meetingId', documents: 'documentId', contracts: 'contractId', conversations: 'conversationId', tasks: 'taskId', followups: 'followupId', opportunities: 'opportunityId', calls: 'callId', users: 'userId', staff: 'userId', admins: 'userId', 'sales-records': 'recordId' };
  for (const [resource, variable] of Object.entries(resourceIds)) {
    result = result.replace(new RegExp(`/${resource}/:id(?=/|$)`), `/${resource}/{{${variable}}}`);
  }
  return result.replace(/:([A-Za-z0-9]+)/g, '{{$1}}');
}

function bodyFor(name, fullPath = '') {
  if (fullPath.endsWith('/sales-manager/leads/assign')) return { leadIds: ['{{leadId}}'], employeeId: '{{employeeId}}' };
  if (fullPath.endsWith('/business-admin/leads/{{leadId}}/assign-manager')) return { managerId: '{{managerId}}' };
  if (Object.prototype.hasOwnProperty.call(exampleBodies, name)) return exampleBodies[name];
  if (name === 'register-sales') return exampleBodies[name];
  return {};
}

function parseRoutes(file, prefix, authMode) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const lines = source.split(/\r?\n/);
  const requests = [];
  let protectedRoutes = false;
  for (const line of lines) {
    if (/router\.use\([^)]*protect/.test(line)) protectedRoutes = true;
    const match = line.match(/router\.(get|post|put|patch|delete)\('([^']+)'/i);
    if (!match) continue;
    const method = match[1].toUpperCase();
    const route = match[2];
    const isProtected = protectedRoutes || /protect/.test(line);
    const name = route.split('/').filter(Boolean).pop() || 'root';
    const fullPath = makePath(prefix, route);
    const req = {
      name: `${method} ${fullPath}`,
      request: {
        method,
        header: [{ key: 'Accept', value: 'application/json' }],
        url: { raw: `{{baseUrl}}${fullPath}`, host: ['{{baseUrl}}'], path: fullPath.split('/').filter(Boolean) },
        description: 'Importable request template. Replace required variables with IDs returned by earlier requests. Check backend controller for role and required-field validation.'
      },
      response: []
    };
    if (isProtected) req.request.auth = { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] };
    if (['POST', 'PUT', 'PATCH'].includes(method)) {
      req.request.header.push({ key: 'Content-Type', value: 'application/json' });
      req.request.body = { mode: 'raw', raw: JSON.stringify(bodyFor(name, fullPath), null, 2), options: { raw: { language: 'json' } } };
    }
    if (name === 'login' || name.startsWith('register-')) {
      req.event = [{ listen: 'test', script: { type: 'text/javascript', exec: [
        "if (pm.response.code >= 200 && pm.response.code < 300) {",
        "  const data = pm.response.json();",
        "  if (data.token) pm.environment.set('token', data.token);",
        "  if (data.user) {",
        "    if (data.user.id) pm.environment.set('userId', data.user.id);",
        "    if (data.user.tenantId) pm.environment.set('tenantId', data.user.tenantId);",
        "    if (data.user.customerId) pm.environment.set('customerId', typeof data.user.customerId === 'object' ? data.user.customerId._id : data.user.customerId);",
        "    if (data.user.role) pm.environment.set('currentRole', data.user.role);",
        "  }",
        "}"
      ] } }];
    }
    const resourceVar = Object.entries({
      '/customers': 'customerId', '/leads': 'leadId', '/deals': 'dealId', '/quotations': 'quotationId',
      '/payments': 'paymentId', '/projects': 'projectId', '/tickets': 'ticketId', '/meetings': 'meetingId',
      '/documents': 'documentId', '/contracts': 'contractId', '/conversations': 'conversationId',
      '/tasks': 'taskId', '/followups': 'followupId', '/opportunities': 'opportunityId', '/calls': 'callId'
    }).find(([segment]) => fullPath.endsWith(segment));
    if (method === 'POST' && resourceVar) {
      req.event = [{ listen: 'test', script: { type: 'text/javascript', exec: [
        "if (pm.response.code >= 200 && pm.response.code < 300) {",
        "  const json = pm.response.json();",
        "  const record = json.data || json;",
        `  if (record._id) pm.environment.set('${resourceVar[1]}', record._id);`,
        "}"
      ] } }];
    }
    requests.push(req);
  }
  // Express chained router.route() declarations used by customer CRUD.
  if (file.endsWith('customerRoutes.js')) {
    for (const [method, route] of [['POST', '/'], ['GET', '/'], ['GET', '/:id'], ['PUT', '/:id']]) {
      const fullPath = makePath(prefix, route);
      const req = {
        name: `${method} ${fullPath}`,
        request: {
          method,
          auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] },
          header: [{ key: 'Accept', value: 'application/json' }],
          url: { raw: `{{baseUrl}}${fullPath}` },
          description: 'Requires staff token with the relevant CRM permission. Replace path ID with a customer _id.'
        }, response: []
      };
      if (['POST', 'PUT'].includes(method)) {
        req.request.header.push({ key: 'Content-Type', value: 'application/json' });
        req.request.body = { mode: 'raw', raw: JSON.stringify(method === 'POST'
          ? { name: 'Postman Demo Customer', mobile: '9876500010', email: 'cust+{{runId}}@example.com', companyName: 'Postman Demo Co', customerType: 'Business', addresses: [{ type: 'Billing', completeAddress: '10 Demo Road', city: 'Pune', state: 'Maharashtra', pincode: '411001', country: 'India' }] }
          : { name: 'Postman Demo Customer Updated', description: 'Updated from Postman' }, null, 2), options: { raw: { language: 'json' } } };
      }
      requests.push(req);
    }
  }
  return requests;
}

const folders = definitions.flatMap(([name, file, prefix, mode]) => {
  const requests = parseRoutes(file, prefix, mode);
  if (name === 'CRM Operations') {
    return [
      { name: 'CRM Operations', description: 'Shared authenticated CRM endpoints. Exact access depends on the logged-in role and controller rules.', item: requests.filter((r) => !r.name.includes('/crm/portal/')) },
      { name: 'Customer Portal', description: 'Customer Portal User endpoints. Log in as a customer portal account before sending these requests.', item: requests.filter((r) => r.name.includes('/crm/portal/')) },
    ];
  }
  return [{
    name,
    description: mode === 'shared' ? 'Public/auth endpoints and endpoints requiring a logged-in user as indicated by the route.' : `Requires a Bearer token. Use a user with the ${mode} role (or a role accepted by the route middleware).`,
    item: requests,
  }];
});

const collection = {
  info: {
    name: 'CRM AI - Role-wise API Testing',
    description: 'Generated from backend Express routes. Set the Postman environment, create/login test users, then run requests folder by folder. Successful auth requests automatically save token and IDs when response fields are present.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
  },
  event: [{ listen: 'prerequest', script: { type: 'text/javascript', exec: ["if (!pm.environment.get('runId')) pm.environment.set('runId', String(Date.now()));"] } }],
  item: folders
};

fs.writeFileSync(output, JSON.stringify(collection, null, 2) + '\n');
console.log(`Wrote ${output} (${folders.reduce((n, f) => n + f.item.length, 0)} requests)`);
