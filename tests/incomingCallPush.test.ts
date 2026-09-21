import { beforeEach, expect, mock, test } from "bun:test";

let accessToken: string | null = "signed-in";
let callState = { status: "idle", callId: null as string | null };
const connect = mock(() => {});
const emit = mock(() => {});
mock.module("../src/stores/authStore", () => ({
  useAuthStore: { getState: () => ({ accessToken }) }
}));
mock.module("../src/stores/voiceCallStore", () => ({
  useVoiceCallStore: { getState: () => callState }
}));
mock.module("../src/services/voiceCallSocket", () => ({
  connectVoiceCallSocket: connect,
  getVoiceCallSocket: () => ({ emit })
}));
const { openIncomingCallPush } = await import("../src/services/incomingCallPush");

beforeEach(() => {
  accessToken = "signed-in";
  callState = { status: "idle", callId: null };
  connect.mockClear();
  emit.mockClear();
});

test("a live notification reconnects and requests authenticated signaling", () => {
  openIncomingCallPush({ callId: "call-1", expiresAt: String(Date.now() + 60000) });
  expect(connect).toHaveBeenCalledTimes(1);
  expect(emit).toHaveBeenCalledWith("call:resume", { callId: "call-1" });
  expect(callState.status).toBe("idle"); // Wait for server confirmation.
});

test("expired, malformed, and missing calls cannot open an overlay", () => {
  for (const data of [undefined, {}, { callId: 4 }, { callId: "" },
    { callId: "old", expiresAt: Date.now() - 1 }, { callId: "bad", expiresAt: "invalid" }]) {
    openIncomingCallPush(data);
  }
  expect(emit).not.toHaveBeenCalled();
});

test("signed-out users do not resume calls", () => {
  accessToken = null;
  openIncomingCallPush({ callId: "call-1" });
  expect(connect).not.toHaveBeenCalled();
});

test("a notification cannot interrupt a different active call", () => {
  callState = { status: "connected", callId: "active" };
  openIncomingCallPush({ callId: "another" });
  expect(emit).not.toHaveBeenCalled();
});
