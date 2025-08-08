import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  isAuthenticated: false,
  hasInviteCode: null, // null = not asked, true = has invite code, false = no invite code
  userToken: null,
  userData: null,
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setAuthenticated: (state, action) => {
      state.isAuthenticated = true;
      state.userToken = action.payload.token;
      state.userData = action.payload.userData;
    },
    setUser: (state, action) => {
      state.userData = action.payload;
    },
    setInviteCodeStatus: (state, action) => {
      state.hasInviteCode = action.payload;
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.hasInviteCode = null;
      state.userToken = null;
      state.userData = null;
    },
    resetInviteCodeStatus: (state) => {
      state.hasInviteCode = null;
    },
  },
});

export const { setAuthenticated, setUser, setInviteCodeStatus, logout, resetInviteCodeStatus } = userSlice.actions;
export default userSlice.reducer; 