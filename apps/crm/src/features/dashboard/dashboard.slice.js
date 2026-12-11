import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { getDashboard } from './dashboard.service.js';

export const loadDashboard = createAsyncThunk('dashboard/load', async () => {
  const data = await getDashboard();
  return data.dashboard;
});

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState: { data: null, status: 'idle', error: null },
  reducers: {
    clearDashboard(state) {
      state.data = null;
      state.status = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadDashboard.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadDashboard.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.data = action.payload;
      })
      .addCase(loadDashboard.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message || 'Dashboard data could not be loaded';
      })
      .addMatcher(
        (action) =>
          [
            'auth/login/fulfilled',
            'auth/restore/fulfilled',
            'auth/logout/fulfilled',
            'auth/logoutAll/fulfilled',
          ].includes(action.type),
        (state) => {
          state.data = null;
          state.status = 'idle';
          state.error = null;
        },
      )
      .addMatcher(
        (action) => ['auth/logout/rejected', 'auth/logoutAll/rejected'].includes(action.type),
        (state) => {
          state.data = null;
          state.status = 'idle';
          state.error = null;
        },
      );
  },
});

export const { clearDashboard } = dashboardSlice.actions;
export const dashboardReducer = dashboardSlice.reducer;
