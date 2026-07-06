import { create } from "zustand";

type SocketState = {
  isConnected: boolean;
  isConnecting: boolean;
  lastError: string | null;
  setConnecting: (isConnecting: boolean) => void;
  setConnected: (isConnected: boolean) => void;
  setLastError: (lastError: string | null) => void;
};

export const useSocketStore = create<SocketState>((set) => ({
  isConnected: false,
  isConnecting: false,
  lastError: null,
  setConnecting: (isConnecting) => set({ isConnecting }),
  setConnected: (isConnected) => set((state) => ({ isConnected, isConnecting: false, lastError: isConnected ? null : state.lastError })),
  setLastError: (lastError) => set({ lastError, isConnecting: false })
}));
