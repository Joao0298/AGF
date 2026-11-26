import axios from 'axios';

const API = '/api/dre';

export interface DREModel {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export type DREValueType = 'INPUT' | 'CALCULATED_SUM' | 'CALCULATED_FORMULA';
export type DREClassification = 'NONE' | 'REVENUE' | 'DEDUCTIONS' | 'COSTS' | 'OPERATING_EXPENSES' | 'FINANCIAL_INCOME' | 'FINANCIAL_EXPENSES' | 'OTHER_INCOME' | 'OTHER_EXPENSES' | 'TAXES';

export interface DREAccount {
  id: string;
  model_id: string;
  parent_id: string | null;
  code: string;
  name: string;
  value_type: DREValueType;
  classification: DREClassification;
  formula: string | null;
  sort_order: number;
  metadata: Record<string, unknown> | null;
  is_active: boolean;
}

export const listDREModels = async () =>
  (await axios.get<DREModel[]>(`${API}/models`)).data;

export const createDREModel = async (payload: { name: string; description?: string }) =>
  (await axios.post<DREModel>(`${API}/models`, payload)).data;

export const listDREAccounts = async (modelId: string) =>
  (await axios.get<DREAccount[]>(`${API}/models/${modelId}/accounts`)).data;

export const createDREAccount = async (
  modelId: string,
  payload: {
    code: string;
    name: string;
    parent_id?: string | null;
    value_type: DREValueType;
    classification?: DREClassification;
    formula?: string | null;
    sort_order: number;
  },
) => (await axios.post<DREAccount>(`${API}/models/${modelId}/accounts`, payload)).data;

export interface DRECalculatedLine {
  account_id: string;
  code: string;
  name: string;
  parent_id: string | null;
  value_type: DREValueType;
  classification: DREClassification;
  value: string;
  is_input: boolean;
  formula: string | null;
}

export interface DRECalculation {
  model_id: string;
  model_name: string;
  period: string;
  lines: DRECalculatedLine[];
  total_inputs: number;
}

export const saveDREValue = async (
  modelId: string,
  accountId: string,
  period: string,
  value: string,
) => (await axios.put<{ account_id: string; period: string; value: string }>(
  `${API}/models/${modelId}/accounts/${accountId}/values/${period}`,
  { value },
)).data;

export const calculateDRE = async (modelId: string, period: string) =>
  (await axios.get<DRECalculation>(`${API}/models/${modelId}/calculate/${period}`)).data;

export interface DREComparisonLine {
  account_id: string;
  code: string;
  name: string;
  parent_id: string | null;
  value_type: DREValueType;
  previous_value: string;
  current_value: string;
  variance: string;
  variance_percent: string | null;
}

export interface DREComparison {
  model_id: string;
  model_name: string;
  previous_period: string;
  current_period: string;
  lines: DREComparisonLine[];
}

export const compareDREPeriods = async (
  modelId: string,
  previousPeriod: string,
  currentPeriod: string,
) => (await axios.get<DREComparison>(
  `${API}/models/${modelId}/compare/${previousPeriod}/${currentPeriod}`,
)).data;

export const downloadDREExcel = async (modelId: string, period: string) =>
  (await axios.get(`${API}/models/${modelId}/export/${period}.xlsx`, {
    responseType: 'blob',
  })).data as Blob;

export interface DREMonthlyTrend {
  period: string;
  revenue: string;
  net_revenue: string;
  gross_profit: string;
  operating_result: string;
  net_result: string;
}

export interface DREIndicators {
  model_id: string;
  model_name: string;
  period: string;
  classified_input_count: number;
  revenue: string;
  deductions: string;
  net_revenue: string;
  costs: string;
  gross_profit: string;
  operating_expenses: string;
  operating_result: string;
  financial_income: string;
  financial_expenses: string;
  other_income: string;
  other_expenses: string;
  taxes: string;
  net_result: string;
  gross_margin_percent: string | null;
  operating_margin_percent: string | null;
  net_margin_percent: string | null;
  monthly_trend: DREMonthlyTrend[];
}

export const getDREIndicators = async (modelId: string, period: string) =>
  (await axios.get<DREIndicators>(`${API}/models/${modelId}/indicators/${period}`)).data;

export const updateDREAccount = async (
  accountId: string,
  payload: { classification: DREClassification },
) => (await axios.patch<DREAccount>(`${API}/accounts/${accountId}`, payload)).data;
