import { create } from "zustand";

export type VoiceCallStatus = "idle" | "ringing" | "connecting" | "connected";

export type VoiceCallParticipant = {
  role: string;
  id: string;
};

type InvitePayload = {
  callId: string;
  from?: VoiceCallParticipant | null;
  callerName?: string | null;
};

type OfferPayload = {
  callId: string;
  offer: RTCSessionDescriptionInit;
};

type CandidatePayload = {
  callId: string;
  candidate: RTCIceCandidateInit;
};

type VoiceCallState = {
  status: VoiceCallStatus;
  callId: string | null;
  callerName: string | null;
  from: VoiceCallParticipant | null;
  error: string | null;
  muted: boolean;
  pendingOffersByCallId: Record<string, RTCSessionDescriptionInit>;
  pendingCandidatesByCallId: Record<string, RTCIceCandidateInit[]>;
  receiveInvite: (payload: InvitePayload) => void;
  receiveOffer: (payload: OfferPayload) => void;
  queueCandidate: (payload: CandidatePayload) => void;
  setConnecting: () => void;
  setConnected: () => void;
  setError: (message: string) => void;
  resetCall: () => void;
  setMuted: (value: boolean) => void;
  consumePendingOffer: (callId: string) => RTCSessionDescriptionInit | null;
  consumePendingCandidates: (callId: string) => RTCIceCandidateInit[];
};

const initialCallState = {
  status: "idle" as VoiceCallStatus,
  callId: null,
  callerName: null,
  from: null,
  error: null,
  muted: false
};

export const useVoiceCallStore = create<VoiceCallState>()((set, get) => ({
  ...initialCallState,
  pendingOffersByCallId: {},
  pendingCandidatesByCallId: {},
  receiveInvite: (payload) => {
    const state = get();
    if (state.callId === payload.callId) {
      return;
    }
    if (state.status !== "idle") {
      return;
    }
    set({
      status: "ringing",
      callId: payload.callId,
      callerName: payload.callerName ?? "Bahiran support",
      from: payload.from ?? null,
      error: null,
      muted: false
    });
  },
  receiveOffer: ({ callId, offer }) => {
    set((state) => ({
      pendingOffersByCallId: {
        ...state.pendingOffersByCallId,
        [callId]: offer
      }
    }));
  },
  queueCandidate: ({ callId, candidate }) => {
    set((state) => ({
      pendingCandidatesByCallId: {
        ...state.pendingCandidatesByCallId,
        [callId]: [...(state.pendingCandidatesByCallId[callId] ?? []), candidate]
      }
    }));
  },
  setConnecting: () => set({ status: "connecting", error: null }),
  setConnected: () => set({ status: "connected", error: null }),
  setError: (message) => set({ error: message }),
  resetCall: () => set(initialCallState),
  setMuted: (muted) => set({ muted }),
  consumePendingOffer: (callId) => {
    const offer = get().pendingOffersByCallId[callId] ?? null;
    if (!offer) {
      return null;
    }
    set((state) => {
      const { [callId]: _offer, ...pendingOffersByCallId } = state.pendingOffersByCallId;
      return { pendingOffersByCallId };
    });
    return offer;
  },
  consumePendingCandidates: (callId) => {
    const candidates = get().pendingCandidatesByCallId[callId] ?? [];
    if (!candidates.length) {
      return [];
    }
    set((state) => {
      const { [callId]: _candidates, ...pendingCandidatesByCallId } = state.pendingCandidatesByCallId;
      return { pendingCandidatesByCallId };
    });
    return candidates;
  }
}));
