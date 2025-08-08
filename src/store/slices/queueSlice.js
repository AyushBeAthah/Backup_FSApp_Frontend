// src/store/slices/queueSlice.js
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  items: [],
};

const queueSlice = createSlice({
  name: 'queue',
  initialState,
  reducers: {
    addQueueItem: (state, action) => {
      state.items.push(action.payload);
    },
    updateQueueItem: (state, action) => {
      const index = state.items.findIndex(item => item.id === action.payload.id);
      if (index !== -1) {
        state.items[index] = action.payload;
      }
    },
    setItems: (state, action) => {
      state.items = action.payload;
    },
    clearQueue: (state) => {
      state.items = [];
    },
  },
});

export const { addQueueItem, updateQueueItem, setItems, clearQueue } = queueSlice.actions;
export default queueSlice.reducer;