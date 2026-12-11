import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import * as authService from './auth.service.js';

function errorMessage(error) {
  return error?.message || 'Authentication failed. Please try again.';
}

export const loginUser = createAsyncThunk('auth/login', authService.login);
export const restoreAuthSession = createAsyncThunk('auth/restore', authService.restoreSession);
export const logoutUser = createAsyncThunk('auth/logout', authService.logout);
export const logoutAllUser = createAsyncThunk('auth/logoutAll', authService.logoutAll);
export const changeUserPassword = createAsyncThunk(
  'auth/changePassword',
  authService.changePassword,
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    status: 'idle',
    error: null,
    initialized: false,
  },
  reducers: {
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
        state.initialized = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.status = 'anonymous';
        state.error = errorMessage(action.error);
        state.initialized = true;
      })
      .addCase(restoreAuthSession.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(restoreAuthSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
        state.initialized = true;
      })
      .addCase(restoreAuthSession.rejected, (state) => {
        state.user = null;
        state.status = 'anonymous';
        state.initialized = true;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.status = 'anonymous';
      })
      .addCase(logoutUser.rejected, (state) => {
        state.user = null;
        state.status = 'anonymous';
      })
      .addCase(logoutAllUser.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(logoutAllUser.fulfilled, (state) => {
        state.user = null;
        state.status = 'anonymous';
      })
      .addCase(logoutAllUser.rejected, (state) => {
        state.user = null;
        state.status = 'anonymous';
      })
      .addCase(changeUserPassword.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(changeUserPassword.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
      })
      .addCase(changeUserPassword.rejected, (state, action) => {
        state.status = 'authenticated';
        state.error = errorMessage(action.error);
      });
  },
});

export const { clearAuthError } = authSlice.actions;
export const authReducer = authSlice.reducer;
