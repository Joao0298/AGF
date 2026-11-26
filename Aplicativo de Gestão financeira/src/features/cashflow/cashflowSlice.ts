import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '../../store';
import { CashflowState, CashflowFilter, Transaction, CashflowReport, CashflowProjection } from './types';
import * as cashflowService from './cashflowService';
import { getErrorMessage } from '../../utils/errors';

const initialState: CashflowState = {
  transactions: [],
  report: null,
  projection: null,
  loading: false,
  pendingRequests: 0,
  error: null,
  filters: {
    period: 'monthly',
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    startDate: null,
    endDate: null,
  },
};

export const fetchTransactions = createAsyncThunk(
  'cashflow/fetchTransactions',
  async (_, { getState, rejectWithValue }) => {
    try {
      const { cashflow } = getState() as RootState;
      return await cashflowService.getTransactions(cashflow.filters);
    } catch (error: unknown) {
      return rejectWithValue(getErrorMessage(error, 'Falha ao buscar transações'));
    }
  }
);

export const fetchCashflowReport = createAsyncThunk(
  'cashflow/fetchReport',
  async (_, { getState, rejectWithValue }) => {
    try {
      const { cashflow } = getState() as RootState;
      return await cashflowService.generateCashflowReport(cashflow.filters);
    } catch (error: unknown) {
      return rejectWithValue(getErrorMessage(error, 'Falha ao gerar relatório de fluxo de caixa'));
    }
  }
);

export const generateCashflowProjection = createAsyncThunk(
  'cashflow/generateProjection',
  async ({ months }: { months: number }, { getState, rejectWithValue }) => {
    try {
      const { cashflow } = getState() as RootState;
      return await cashflowService.generateCashflowProjection(cashflow.filters, months);
    } catch (error: unknown) {
      return rejectWithValue(getErrorMessage(error, 'Falha ao gerar projeção de fluxo de caixa'));
    }
  }
);

const cashflowSlice = createSlice({
  name: 'cashflow',
  initialState,
  reducers: {
    setFilters: (state, action: PayloadAction<Partial<CashflowFilter>>) => {
      state.filters = {
        ...state.filters,
        ...action.payload,
      };
    },
    resetFilters: (state) => {
      state.filters = initialState.filters;
    },
    addTransaction: (state, action: PayloadAction<Transaction>) => {
      state.transactions.push(action.payload);
    },
    updateTransaction: (state, action: PayloadAction<{ id: string; data: Partial<Transaction> }>) => {
      const { id, data } = action.payload;
      const index = state.transactions.findIndex(tx => tx.id === id);
      if (index !== -1) {
        state.transactions[index] = { ...state.transactions[index], ...data };
      }
    },
    removeTransaction: (state, action: PayloadAction<string>) => {
      state.transactions = state.transactions.filter(tx => tx.id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Transactions
      .addCase(fetchTransactions.pending, (state) => {
        state.pendingRequests += 1;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTransactions.fulfilled, (state, action: PayloadAction<Transaction[]>) => {
        state.pendingRequests = Math.max(0, state.pendingRequests - 1);
        state.loading = state.pendingRequests > 0;
        state.transactions = action.payload;
      })
      .addCase(fetchTransactions.rejected, (state, action) => {
        state.pendingRequests = Math.max(0, state.pendingRequests - 1);
        state.loading = state.pendingRequests > 0;
        state.error = action.payload as string;
      })
      // Fetch Cashflow Report
      .addCase(fetchCashflowReport.pending, (state) => {
        state.pendingRequests += 1;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCashflowReport.fulfilled, (state, action: PayloadAction<CashflowReport>) => {
        state.pendingRequests = Math.max(0, state.pendingRequests - 1);
        state.loading = state.pendingRequests > 0;
        state.report = action.payload;
      })
      .addCase(fetchCashflowReport.rejected, (state, action) => {
        state.pendingRequests = Math.max(0, state.pendingRequests - 1);
        state.loading = state.pendingRequests > 0;
        state.error = action.payload as string;
      })
      // Generate Cashflow Projection
      .addCase(generateCashflowProjection.pending, (state) => {
        state.pendingRequests += 1;
        state.loading = true;
        state.error = null;
      })
      .addCase(generateCashflowProjection.fulfilled, (state, action: PayloadAction<CashflowProjection>) => {
        state.pendingRequests = Math.max(0, state.pendingRequests - 1);
        state.loading = state.pendingRequests > 0;
        state.projection = action.payload;
      })
      .addCase(generateCashflowProjection.rejected, (state, action) => {
        state.pendingRequests = Math.max(0, state.pendingRequests - 1);
        state.loading = state.pendingRequests > 0;
        state.error = action.payload as string;
      });
  },
});

export const {
  setFilters,
  resetFilters,
  addTransaction,
  updateTransaction,
  removeTransaction,
} = cashflowSlice.actions;

export const selectCashflow = (state: RootState) => state.cashflow;

export default cashflowSlice.reducer;