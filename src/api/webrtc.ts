import { api } from "../lib/axios";

type IceServersResponse = {
  iceServers: RTCIceServer[];
};

export const VOICE_SERVICE_UNAVAILABLE_MESSAGE =
  "Voice call service is temporarily unavailable. Please try again later.";

export async function getIceServers(): Promise<RTCIceServer[]> {
  try {
    const response = await api.get<IceServersResponse>("/api/webrtc/ice-servers");
    return response.data.iceServers;
  } catch (error) {
    if (typeof error === "object" && error && "response" in error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (status === 503) {
        throw new Error(VOICE_SERVICE_UNAVAILABLE_MESSAGE);
      }
    }
    throw error;
  }
}
