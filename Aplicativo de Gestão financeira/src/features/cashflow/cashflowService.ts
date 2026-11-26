import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { CashflowFilter, Transaction, CashflowReport, CashflowProjection } from './types';

const API_URL = '/api/cashflow';
const mockToday = new Date();
const mockYear = mockToday.getFullYear();
const mockMonth = mockToday.getMonth();
const lastDayOfMockMonth = new Date(mockYear, mockMonth + 1, 0).getDate();
const mockDate = (day: number) =>
  new Date(
    mockYear,
    mockMonth,
    Math.max(1, Math.round((day * mockToday.getDate()) / lastDayOfMockMonth))
  );

// Mock data for development
const MOCK_TRANSACTIONS: Transaction[] = [
  {
    id: uuidv4(),
    date: mockDate(2),
    description: 'Venda de Produtos',
    amount: 15000,
    type: 'income',
    category: 'sales',
    status: 'confirmed',
    paymentMethod: 'credit_card',
  },
  {
    id: uuidv4(),
    date: mockDate(5),
    description: 'Pagamento de Fornecedor',
    amount: 8000,
    type: 'expense',
    category: 'suppliers',
    status: 'confirmed',
    paymentMethod: 'bank_transfer',
  },
  {
    id: uuidv4(),
    date: mockDate(10),
    description: 'Venda de Serviços',
    amount: 12000,
    type: 'income',
    category: 'services',
    status: 'confirmed',
    paymentMethod: 'cash',
  },
  {
    id: uuidv4(),
    date: mockDate(15),
    description: 'Folha de Pagamento',
    amount: 22000,
    type: 'expense',
    category: 'payroll',
    status: 'confirmed',
    paymentMethod: 'bank_transfer',
  },
  {
    id: uuidv4(),
    date: mockDate(18),
    description: 'Venda de Produtos',
    amount: 9000,
    type: 'income',
    category: 'sales',
    status: 'confirmed',
    paymentMethod: 'credit_card',
  },
  {
    id: uuidv4(),
    date: mockDate(20),
    description: 'Aluguel',
    amount: 5000,
    type: 'expense',
    category: 'rent',
    status: 'confirmed',
    paymentMethod: 'bank_transfer',
  },
  {
    id: uuidv4(),
    date: mockDate(25),
    description: 'Pagamento de Impostos',
    amount: 7500,
    type: 'expense',
    category: 'taxes',
    status: 'confirmed',
    paymentMethod: 'bank_transfer',
  },
  {
    id: uuidv4(),
    date: mockDate(28),
    description: 'Venda de Serviços',
    amount: 8000,
    type: 'income',
    category: 'services',
    status: 'confirmed',
    paymentMethod: 'credit_card',
  },
  {
    id: uuidv4(),
    date: mockDate(30),
    description: 'Despesas Diversas',
    amount: 3000,
    type: 'expense',
    category: 'others',
    status: 'confirmed',
    paymentMethod: 'cash',
  },
  {
    id: uuidv4(),
    date: new Date(mockYear, mockMonth + 1, 5),
    description: 'Venda Futura',
    amount: 10000,
    type: 'income',
    category: 'sales',
    status: 'pending',
    paymentMethod: 'credit_card',
  },
];

// Mock Cashflow Projection for development
const MOCK_CASHFLOW_PROJECTION: CashflowProjection = {
  startBalance: 33500,
  months: Array.from({ length: 6 }, (_, i) => {
    const month = new Date().getMonth() + i;
    const year = new Date().getFullYear() + Math.floor((new Date().getMonth() + i) / 12);
    const monthIndex = month % 12;

    return {
      month: monthIndex,
      year: year,
      projectedIncome: 45000,
      projectedExpense: 42000,
      projectedBalance: 0,
    };
  }),
  scenarios: {
    optimistic: {
      growthRate: 0.05,
      months: [] // Will be calculated
    },
    pessimistic: {
      growthRate: -0.03,
      months: [] // Will be calculated
    },
  },
};

// Calculate balances and fill scenarios
let balance = MOCK_CASHFLOW_PROJECTION.startBalance;
MOCK_CASHFLOW_PROJECTION.months = MOCK_CASHFLOW_PROJECTION.months.map(month => {
  balance = balance + month.projectedIncome - month.projectedExpense;
  month.projectedBalance = balance;
  return month;
});

// Calculate optimistic scenario
balance = MOCK_CASHFLOW_PROJECTION.startBalance;
MOCK_CASHFLOW_PROJECTION.scenarios.optimistic.months = MOCK_CASHFLOW_PROJECTION.months.map(month => {
  const optimisticIncome = month.projectedIncome * (1 + MOCK_CASHFLOW_PROJECTION.scenarios.optimistic.growthRate);
  const optimisticExpense = month.projectedExpense;
  balance = balance + optimisticIncome - optimisticExpense;

  return {
    month: month.month,
    year: month.year,
    projectedIncome: optimisticIncome,
    projectedExpense: optimisticExpense,
    projectedBalance: balance,
  };
});

// Calculate pessimistic scenario
balance = MOCK_CASHFLOW_PROJECTION.startBalance;
MOCK_CASHFLOW_PROJECTION.scenarios.pessimistic.months = MOCK_CASHFLOW_PROJECTION.months.map(month => {
  const pessimisticIncome = month.projectedIncome * (1 + MOCK_CASHFLOW_PROJECTION.scenarios.pessimistic.growthRate);
  const pessimisticExpense = month.projectedExpense * 1.02; // 2% increase in expenses
  balance = balance + pessimisticIncome - pessimisticExpense;

  return {
    month: month.month,
    year: month.year,
    projectedIncome: pessimisticIncome,
    projectedExpense: pessimisticExpense,
    projectedBalance: balance,
  };
});

const getPeriodBounds = (filters: CashflowFilter) => {
  if (filters.period === 'custom' && filters.startDate && filters.endDate) {
    return { startDate: filters.startDate, endDate: filters.endDate };
  }

  const month = filters.month ?? mockMonth;
  const referenceDay = Math.min(
    mockToday.getDate(),
    new Date(filters.year, month + 1, 0).getDate()
  );
  const referenceDate = new Date(filters.year, month, referenceDay);

  if (filters.period === 'daily') {
    const startDate = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    return { startDate, endDate: new Date(startDate) };
  }

  if (filters.period === 'weekly') {
    const startDate = new Date(referenceDate);
    const dayOfWeek = (startDate.getDay() + 6) % 7;
    startDate.setDate(startDate.getDate() - dayOfWeek);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 6);
    return { startDate, endDate };
  }

  if (filters.period === 'yearly') {
    return {
      startDate: new Date(filters.year, 0, 1),
      endDate: new Date(filters.year, 11, 31),
    };
  }

  return {
    startDate: new Date(filters.year, month, 1),
    endDate: new Date(filters.year, month + 1, 0),
  };
};

const getFilteredMockTransactions = (filters: CashflowFilter): Transaction[] => {
  const { startDate, endDate } = getPeriodBounds(filters);
  const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999).getTime();

  return MOCK_TRANSACTIONS.filter((transaction) => {
    const date = transaction.date.getTime();
    return (
      date >= start &&
      date <= end &&
      (!filters.categories?.length || filters.categories.includes(transaction.category)) &&
      (!filters.types?.length || filters.types.includes(transaction.type)) &&
      (!filters.status?.length || filters.status.includes(transaction.status))
    );
  });
};

// Get transactions based on filters
export const getTransactions = async (filters: CashflowFilter): Promise<Transaction[]> => {
  if (import.meta.env.DEV) {
    return new Promise(resolve => {
      setTimeout(() => resolve(getFilteredMockTransactions(filters)), 500);
    });
  }

  const response = await axios.get(API_URL, { params: filters });
  return response.data;
};

// Generate cashflow report based on filters
export const generateCashflowReport = async (filters: CashflowFilter): Promise<CashflowReport> => {
  if (import.meta.env.DEV) {
    return new Promise(resolve => {
      setTimeout(() => {
        const { startDate, endDate } = getPeriodBounds(filters);
        const transactions = getFilteredMockTransactions(filters)
          .filter(transaction => transaction.status === 'confirmed');
        const income = transactions
          .filter(transaction => transaction.type === 'income')
          .reduce((total, transaction) => total + transaction.amount, 0);
        const expense = transactions
          .filter(transaction => transaction.type === 'expense')
          .reduce((total, transaction) => total + transaction.amount, 0);
        const dailyCashflow = [];
        let balance = 35000;

        for (
          let date = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
          date <= endDate;
          date.setDate(date.getDate() + 1)
        ) {
          const dailyTransactions = transactions.filter(
            transaction =>
              transaction.date.getFullYear() === date.getFullYear() &&
              transaction.date.getMonth() === date.getMonth() &&
              transaction.date.getDate() === date.getDate()
          );
          const dailyIncome = dailyTransactions
            .filter(transaction => transaction.type === 'income')
            .reduce((total, transaction) => total + transaction.amount, 0);
          const dailyExpense = dailyTransactions
            .filter(transaction => transaction.type === 'expense')
            .reduce((total, transaction) => total + transaction.amount, 0);
          balance += dailyIncome - dailyExpense;
          dailyCashflow.push({
            date: new Date(date),
            income: dailyIncome,
            expense: dailyExpense,
            balance,
          });
        }

        const details = transactions.reduce<CashflowReport['details']>(
          (totals, transaction) => {
            const categoryTotals = totals[transaction.type];
            categoryTotals[transaction.category] =
              (categoryTotals[transaction.category] || 0) + transaction.amount;
            return totals;
          },
          { income: {}, expense: {} }
        );

        resolve({
          period: {
            type: filters.period,
            year: filters.year,
            month: filters.period === 'yearly' ? null : filters.month,
            startDate,
            endDate,
          },
          summary: {
            openingBalance: 35000,
            totalIncome: income,
            totalExpense: expense,
            closingBalance: 35000 + income - expense,
            netCashflow: income - expense,
          },
          details,
          dailyCashflow,
        });
      }, 500);
    });
  }

  const response = await axios.get(`${API_URL}/report`, { params: filters });
  return response.data;
};

// Generate cashflow projection for specified months ahead
export const generateCashflowProjection = async (
  filters: CashflowFilter,
  months: number
): Promise<CashflowProjection> => {
  // For development, return mock projection
  if (import.meta.env.DEV) {
    console.log('Generating mock cashflow projection for', months, 'months with filters:', filters);

    // Adjust projection length based on requested months
    const adjustedProjection = {
      ...MOCK_CASHFLOW_PROJECTION,
      months: MOCK_CASHFLOW_PROJECTION.months.slice(0, months),
    };

    // Update scenarios
    adjustedProjection.scenarios.optimistic.months =
      MOCK_CASHFLOW_PROJECTION.scenarios.optimistic.months.slice(0, months);
    adjustedProjection.scenarios.pessimistic.months =
      MOCK_CASHFLOW_PROJECTION.scenarios.pessimistic.months.slice(0, months);

    return new Promise(resolve => {
      setTimeout(() => resolve(adjustedProjection), 1000);
    });
  }

  const response = await axios.get(`${API_URL}/projection`, {
    params: { ...filters, months }
  });
  return response.data;
};

// Create a new transaction
export const createTransaction = async (transaction: Omit<Transaction, 'id'>): Promise<Transaction> => {
  const response = await axios.post(API_URL, transaction);
  return response.data;
};

// Update an existing transaction
export const updateTransaction = async (id: string, data: Partial<Transaction>): Promise<Transaction> => {
  const response = await axios.put(`${API_URL}/${id}`, data);
  return response.data;
};

// Delete a transaction
export const deleteTransaction = async (id: string): Promise<void> => {
  await axios.delete(`${API_URL}/${id}`);
};