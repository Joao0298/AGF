import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '../../store';

interface UIState {
  sidebarOpen: boolean;
  darkMode: boolean;
  currentModal: string | null;
  alerts: Alert[];
}

export interface Alert {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
  autoClose?: boolean;
  duration?: number;
}

const initialState: UIState = {
  sidebarOpen: true,
  darkMode: false,
  currentModal: null,
  alerts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen: (state, action: PayloadAction<boolean>) => {
      state.sidebarOpen = action.payload;
    },
    toggleDarkMode: (state) => {
      state.darkMode = !state.darkMode;
    },
    setDarkMode: (state, action: PayloadAction<boolean>) => {
      state.darkMode = action.payload;
    },
    openModal: (state, action: PayloadAction<string>) => {
      state.currentModal = action.payload;
    },
    closeModal: (state) => {
      state.currentModal = null;
    },
    addAlert: (state, action: PayloadAction<Omit<Alert, 'id'>>) => {
      const id = Date.now().toString();
      state.alerts.push({ ...action.payload, id });
    },
    removeAlert: (state, action: PayloadAction<string>) => {
      state.alerts = state.alerts.filter((alert) => alert.id !== action.payload);
    },
    clearAlerts: (state) => {
      state.alerts = [];
    },
  },
});

export const {
  toggleSidebar,
  setSidebarOpen,
  toggleDarkMode,
  setDarkMode,
  openModal,
  closeModal,
  addAlert,
  removeAlert,
  clearAlerts,
} = uiSlice.actions;

export const selectUI = (state: RootState) => state.ui;
export const selectSidebarOpen = (state: RootState) => state.ui.sidebarOpen;
export const selectDarkMode = (state: RootState) => state.ui.darkMode;
export const selectCurrentModal = (state: RootState) => state.ui.currentModal;
export const selectAlerts = (state: RootState) => state.ui.alerts;

export default uiSlice.reducer;