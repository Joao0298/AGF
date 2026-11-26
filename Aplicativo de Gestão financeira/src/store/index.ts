import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice';
import dreReducer from '../features/dre/dreSlice';
import cashflowReducer from '../features/cashflow/cashflowSlice';
import uiReducer from '../features/ui/uiSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    dre: dreReducer,
    cashflow: cashflowReducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          'dre/setFilters',
          'cashflow/setFilters',
          'dre/fetchReport/fulfilled',
          'cashflow/fetchTransactions/fulfilled',
          'cashflow/fetchReport/fulfilled',
        ],
        ignoredPaths: [
          'dre.filters.startDate',
          'dre.filters.endDate',
          'dre.report.period.startDate',
          'dre.report.period.endDate',
          'dre.report.previousPeriod',
          'cashflow.filters.startDate',
          'cashflow.filters.endDate',
          'cashflow.transactions',
          'cashflow.report.period.startDate',
          'cashflow.report.period.endDate',
          'cashflow.report.dailyCashflow',
        ],
      },
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;