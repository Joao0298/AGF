export type DREItemType = 'revenue' | 'deduction' | 'cost' | 'expense' | 'tax' | 'calculation';
export type DREItemCategory = 'operational' | 'financial' | 'tax';
export type DREPeriod = 'monthly' | 'quarterly' | 'yearly' | 'custom';

export interface DREItem {
  id: string;
  code: string;
  name: string;
  type: DREItemType;
  value: number;
  formula?: string;
  category: DREItemCategory;
  parentId: string | null;
  level: number;
}

export interface DREFilter {
  period: DREPeriod;
  year: number;
  month: number | null;
  quarter: number | null;
  startDate: Date | null;
  endDate: Date | null;
  comparisonPeriod: {
    period: DREPeriod;
    year: number;
    month?: number;
    quarter?: number;
    startDate?: Date;
    endDate?: Date;
  } | null;
}

export interface DREItemAnalysis extends DREItem {
  percentOfRevenue: number;
  percentChange?: number;
}

export interface DREReport {
  period: {
    type: DREPeriod;
    year: number;
    month: number | null;
    quarter: number | null;
    startDate: Date | null;
    endDate: Date | null;
  };
  totalRevenue: number;
  netRevenue: number;
  grossProfit: number;
  operatingProfit: number;
  profitBeforeTax: number;
  netProfit: number;
  profitMargin: number;
  items: DREItem[];
  analysis: {
    vertical: DREItemAnalysis[];
    horizontal: DREItemAnalysis[] | null;
  };
  previousPeriod: DREReport | null;
}

export interface DREState {
  items: DREItem[];
  report: DREReport | null;
  loading: boolean;
  error: string | null;
  filters: DREFilter;
}