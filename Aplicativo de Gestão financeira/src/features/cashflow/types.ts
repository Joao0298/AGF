export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'pending' | 'confirmed' | 'cancelled';
export type PaymentMethod = 'cash' | 'credit_card' | 'debit_card' | 'bank_transfer' | 'check' | 'other';
export type CashflowPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface Transaction {
  id: string;
  date: Date;
  description: string;
  amount: number;
  type: TransactionType;
  category: string;
  status: TransactionStatus;
  paymentMethod: PaymentMethod;
  notes?: string;
  attachments?: string[];
}

export interface CashflowFilter {
  period: CashflowPeriod;
  year: number;
  month: number | null;
  startDate: Date | null;
  endDate: Date | null;
  categories?: string[];
  types?: TransactionType[];
  status?: TransactionStatus[];
}

export interface DailyCashflow {
  date: Date;
  income: number;
  expense: number;
  balance: number;
}

export interface CashflowReport {
  period: {
    type: CashflowPeriod;
    year: number;
    month: number | null;
    startDate: Date | null;
    endDate: Date | null;
  };
  summary: {
    openingBalance: number;
    totalIncome: number;
    totalExpense: number;
    closingBalance: number;
    netCashflow: number;
  };
  details: {
    income: Record<string, number>;
    expense: Record<string, number>;
  };
  dailyCashflow: DailyCashflow[];
}

export interface ProjectionMonth {
  month: number;
  year: number;
  projectedIncome: number;
  projectedExpense: number;
  projectedBalance: number;
}

export interface CashflowProjection {
  startBalance: number;
  months: ProjectionMonth[];
  scenarios: {
    optimistic: {
      growthRate: number;
      months: ProjectionMonth[];
    };
    pessimistic: {
      growthRate: number;
      months: ProjectionMonth[];
    };
  };
}

export interface CashflowState {
  transactions: Transaction[];
  report: CashflowReport | null;
  projection: CashflowProjection | null;
  loading: boolean;
  pendingRequests: number;
  error: string | null;
  filters: CashflowFilter;
}