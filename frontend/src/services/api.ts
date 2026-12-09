import axios from 'axios';
import type {
  Agent,
  AuthResponse,
  Conflict,
  Decision,
  EvaluateTransactionRequest,
  EvaluateTransactionResponse,
  Policy,
  HumanReview,
  SystemStatus,
  Transaction,
  User,
  WebhookPaymentRequest,
  DashboardKPIs
} from '../types';

export const TOKEN_STORAGE_KEY = 'agentguard_token';

const client = axios.create({
  baseURL: '', // Same-origin in production, proxied via Vite in dev
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const api = {
  // Auth & Workspace
  login: (username: string, password: string) =>
    client.post<AuthResponse>('/api/auth/login', { username, password }).then(res => res.data),
  register: (payload: { username: string; full_name: string; password: string; organization?: string; job_title?: string }) =>
    client.post<AuthResponse>('/api/auth/register', payload).then(res => res.data),
  getMe: () => client.get<User>('/api/auth/me').then(res => res.data),
  updateProfile: (payload: { full_name: string; organization: string; job_title?: string }) =>
    client.patch<User>('/api/auth/profile', payload).then(res => res.data),
  changePassword: (current_password: string, new_password: string) =>
    client.post<{ message: string }>('/api/auth/change-password', { current_password, new_password }).then(res => res.data),
  getTeam: () => client.get<User[]>('/api/auth/team').then(res => res.data),

  // System & Webhooks
  getSystemStatus: () => client.get<SystemStatus>('/api/system/status').then(res => res.data),
  ingestWebhook: (payload: WebhookPaymentRequest) =>
    client.post<any>('/api/webhooks/payment-failed', payload).then(res => res.data),

  // Analytics
  getDashboardKPIs: () => client.get<DashboardKPIs>('/api/analytics/dashboard').then(res => res.data),
  getDecisionBreakdown: () => client.get<Array<{ name: string; value: number }>>('/api/analytics/decision-breakdown').then(res => res.data),
  getAgentPerformance: () => client.get<any[]>('/api/analytics/agent-performance').then(res => res.data),
  getPolicyTriggers: () => client.get<any[]>('/api/analytics/policy-triggers').then(res => res.data),
  getRiskDistribution: () => client.get<any[]>('/api/analytics/risk-distribution').then(res => res.data),
  getRecentActivity: () => client.get<any[]>('/api/analytics/recent-activity').then(res => res.data),
  getRecoveryHistory: () => client.get<Array<{ name: string; AtRisk: number; Recovered: number }>>('/api/analytics/recovery-history').then(res => res.data),

  // Simulation
  runSimulation: (useLlm = false) =>
    client.post<{ message: string; status: string; use_llm?: boolean; llm_configured?: boolean }>('/api/simulation/run', { use_llm: useLlm }).then(res => res.data),
  getSimulationStatus: () => client.get<any>('/api/simulation/status').then(res => res.data),
  evaluateTransaction: (payload: EvaluateTransactionRequest) =>
    client.post<EvaluateTransactionResponse>('/api/simulation/evaluate', payload).then(res => res.data),
  resetDemoData: () =>
    client.post<{ message: string; simulation_run_id: string }>('/api/simulation/reset').then(res => res.data),

  // Agents, Transactions & Policies
  getAgents: () => client.get<Agent[]>('/api/agents').then(res => res.data),
  toggleAgent: (agentId: string) => client.patch<any>(`/api/agents/${agentId}/toggle`).then(res => res.data),
  getTransactions: (status?: string, riskLevel?: string) => {
    const params: Record<string, string> = {};
    if (status) params.status = status;
    if (riskLevel) params.risk_level = riskLevel;
    return client.get<Transaction[]>('/api/transactions', { params }).then(res => res.data);
  },
  getPolicies: () => client.get<Policy[]>('/api/policies').then(res => res.data),
  togglePolicy: (id: string) => client.patch<any>(`/api/policies/${id}/toggle`).then(res => res.data),
  updatePolicy: (id: string, parameterValue: string) =>
    client.patch<any>(`/api/policies/${id}`, { parameter_value: parameterValue }).then(res => res.data),

  // Decisions & Conflicts
  getDecisions: (policyDecision?: string) => {
    const params = policyDecision ? { policy_decision: policyDecision } : {};
    return client.get<Decision[]>('/api/decisions', { params }).then(res => res.data);
  },
  getConflicts: () => client.get<Conflict[]>('/api/conflicts').then(res => res.data),

  // Human Reviews
  getReviews: () => client.get<HumanReview[]>('/api/reviews').then(res => res.data),
  processReview: (id: string, action: 'APPROVE' | 'REJECT' | 'MODIFY', notes?: string, modifiedAction?: string) => {
    return client.post<any>(`/api/reviews/${id}/action`, {
      action,
      notes,
      modified_action: modifiedAction
    }).then(res => res.data);
  }
};
export default api;
