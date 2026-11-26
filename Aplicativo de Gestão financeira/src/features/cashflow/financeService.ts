import axios from 'axios';

const API = '/api/finance';

export interface FinanceCategory {
  id: string;
  name: string;
  category_type: 'income' | 'expense';
  description: string | null;
  color: string | null;
  is_active: boolean;
}

export interface FinanceAccount {
  id: string;
  name: string;
  account_type: 'cash' | 'checking' | 'savings' | 'investment' | 'other';
  bank_name: string | null;
  opening_balance: string | number;
  is_active: boolean;
}

export interface FinanceTransaction {
  id: string;
  description: string;
  transaction_type: 'income' | 'expense';
  status: 'pending' | 'paid' | 'cancelled';
  amount: string | number;
  currency: string;
  transaction_date: string;
  due_date: string | null;
  paid_at: string | null;
  financial_account_id: string | null;
  category_id: string | null;
  chart_account_id: string | null;
  reference: string | null;
  notes: string | null;
}

export interface TransactionPayload {
  description: string;
  transaction_type: 'income' | 'expense';
  amount: number;
  transaction_date: string;
  due_date?: string | null;
  status: 'pending' | 'paid';
  financial_account_id?: string | null;
  category_id?: string | null;
  notes?: string | null;
}

export const listCategories = async () =>
  (await axios.get<FinanceCategory[]>(`${API}/categories`)).data;

export const createCategory = async (payload: {
  name: string;
  category_type: 'income' | 'expense';
}) => (await axios.post<FinanceCategory>(`${API}/categories`, payload)).data;

export const listAccounts = async () =>
  (await axios.get<FinanceAccount[]>(`${API}/accounts`)).data;

export const createAccount = async (payload: {
  name: string;
  account_type: FinanceAccount['account_type'];
  bank_name?: string;
  opening_balance: number;
}) => (await axios.post<FinanceAccount>(`${API}/accounts`, payload)).data;

export const listTransactions = async (params?: {
  transaction_type?: 'income' | 'expense';
  status?: 'pending' | 'paid' | 'cancelled';
  start_date?: string;
  end_date?: string;
}) => (await axios.get<FinanceTransaction[]>(`${API}/transactions`, { params })).data;

export const createTransaction = async (payload: TransactionPayload) =>
  (await axios.post<FinanceTransaction>(`${API}/transactions`, payload)).data;

export const updateTransactionStatus = async (
  id: string,
  status: 'pending' | 'paid' | 'cancelled'
) => (await axios.patch<FinanceTransaction>(`${API}/transactions/${id}/status`, { status })).data;
