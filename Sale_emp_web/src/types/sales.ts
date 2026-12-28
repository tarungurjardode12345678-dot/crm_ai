export type SalesNavSection =
  | 'dashboard'
  | 'leads'
  | 'customers'
  | 'documents'
  | 'inbox'
  | 'deals'
  | 'quotations'
  | 'tasks'
  | 'followups'
  | 'reminders'
  | 'meetings'
  | 'calls'
  | 'performance'
  | 'notifications'
  | 'profile'
  | 'help';

export type AvailabilityStatus = 'Available' | 'Busy' | 'On Leave' | 'Offline';

export interface SalesEmployeeProfile {
  id: string;
  name: string;
  email: string;
  mobile: string;
  employeeId: string;
  designation: string;
  department: string;
  reportingManagerName: string;
  availabilityStatus: AvailabilityStatus;
  monthlySalesTarget: number;
  joiningDate: string;
  role: string;
  permissions: string[];
  organizationName: string;
  organizationId: string;
  organizationLogo?: string;
  tenantId: string;
}

export interface SalesDashboardKPIs {
  totalAssignedLeads: number;
  newLeads: number;
  uncontactedLeads: number;
  contactedLeads: number;
  interestedLeads: number;
  qualifiedLeads: number;
  proposalSentLeads: number;
  negotiationLeads: number;
  wonLeads: number;
  lostLeads: number;
  followUpPending: number;
  overdueFollowUps: number;
  todaysTasks: number;
  pendingTasks: number;
  completedTasks: number;
  upcomingMeetings: number;
  totalCustomers: number;
  totalDeals: number;
  totalQuotationValue: number;
  convertedRevenue: number;
}

export interface SalesDashboardData {
  employee: SalesEmployeeProfile;
  kpis: SalesDashboardKPIs;
  targetProgress: {
    monthlyTarget: number;
    achievedAmount: number;
    remainingTarget: number;
    achievementPct: number;
    dealsWonCount: number;
    expectedRevenue: number;
    conversionRate: number;
  };
  sourceBreakdown: Array<{ source: string; count: number }>;
  leads: any[];
  customers: any[];
  deals: any[];
  quotations: any[];
  tasks: any[];
  followUps: any[];
  meetings: any[];
  calls: any[];
  conversations: any[];
  notifications: any[];
  products: any[];
}
