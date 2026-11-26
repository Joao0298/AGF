import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '../../store';
import { DREFilter, DREItem, DREState } from './types';

const initialState: DREState = {
  items: [],
  report: null,
  loading: false,
  error: null,
  filters: {
    period: 'monthly',
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    quarter: Math.floor(new Date().getMonth() / 3) + 1,
    startDate: null,
    endDate: null,
    comparisonPeriod: null,
  },
};

const dreSlice = createSlice({
  name: 'dre',
  initialState,
  reducers: {
    setFilters: (state, action: PayloadAction<Partial<DREFilter>>) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    resetFilters: (state) => {
      state.filters = initialState.filters;
    },
    addDREItem: (state, action: PayloadAction<DREItem>) => {
      state.items.push(action.payload);
    },
    updateDREItem: (state, action: PayloadAction<{ id: string; data: Partial<DREItem> }>) => {
      const { id, data } = action.payload;
      const index = state.items.findIndex((item) => item.id === id);
      if (index !== -1) state.items[index] = { ...state.items[index], ...data };
    },
    removeDREItem: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
  },
});

export const { setFilters, resetFilters, addDREItem, updateDREItem, removeDREItem } = dreSlice.actions;
export const selectDRE = (state: RootState) => state.dre;
export default dreSlice.reducer;
