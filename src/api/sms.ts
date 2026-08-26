import { api } from "../lib/axios";
import type { AuthResponse } from "../types";

const role = "user";

export function sendRegisterOtp(payload: { phone: string; name: string; password: string; registeredBy?: string }) {
  return api
    .post<{ message?: string }>("/api/sms/send-register-otp", { ...payload, role })
    .then((response) => {
      // console.log("POST /api/sms/send-register-otp response:", response.data);
      return response.data;
    });
}

export function sendLoginOtp(payload: { phone: string }) {
  return api
    .post<{ message?: string }>("/api/sms/send-login-otp", {
      phone: payload.phone,
      role
    })
    .then((response) => {
      // console.log("POST /api/sms/send-login-otp response:", response.data);
      return response.data;
    });
}

export function verifyRegisterOtp(payload: { phone: string; otp: string }) {
  // console.log("verifyRegisterOtp payload:", { phone: payload.phone, role, code: payload.otp });
  return api
    .post<AuthResponse>("/api/sms/verify-register-otp", {
      phone: payload.phone,
      role,
      code: payload.otp
    })
    .then((response) => response.data);
}

export function sendForgotOtp(payload: { phone: string }) {
  // console.log("sendForgotOtp payload:", {...payload , role});
  return api
    .post<{ message?: string }>("/api/sms/send-forgot-otp", {
      phone: payload.phone,
      role
    })
    .then((response) => response.data);
}

export function verifyForgotOtp(payload: { phone: string; otp: string }) {
  return api
    .post<{ message?: string }>("/api/sms/verify-forgot-otp", {
      phone: payload.phone,
      role,
      code: payload.otp
    })
    .then((response) => response.data);
}


export function resetPassword(payload: { phone: string; newPassword: string }) {
  return api
    .post<{ message?: string }>("/api/sms/reset-password", {
      phone: payload.phone,
      role,
      newPassword: payload.newPassword
    })
    .then((response) => response.data);
}
