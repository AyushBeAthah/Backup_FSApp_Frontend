// src/store/rootReducer.js
import { combineReducers } from '@reduxjs/toolkit';
import queueReducer from './slices/queueSlice';
import userReducer from './slices/userSlice';

const rootReducer = combineReducers({
  queue: queueReducer,
  user: userReducer,
});

export default rootReducer;