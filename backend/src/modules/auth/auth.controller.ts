import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated } from "../../utils/apiResponse.js";
import { UnauthorizedError } from "../../utils/apiError.js";
import * as authService from "./auth.service.js";

// ─────────────────────────────────────────
// SIGNUP
// ─────────────────────────────────────────
export const signup = asyncHandler(async (req, res) => {
  const user = await authService.signup(req.body);

  sendCreated(
    res,
    "Account created successfully — please check your email to verify your account",
    user
  );
});

// ─────────────────────────────────────────
// VERIFY EMAIL
// ─────────────────────────────────────────
export const verifyEmail = asyncHandler(async (req, res) => {
  const result = await authService.verifyEmail(req.body.token);
  sendSuccess(res, result.message, null);
});

// ─────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────
export const login = asyncHandler(async (req, res) => {
  const deviceInfo = req.headers["user-agent"];
  const ipAddress = req.ip;

  const { accessToken, refreshToken, user } = await authService.login(
    req.body,
    deviceInfo,
    ipAddress
  );

  // set refresh token in httpOnly cookie
  // httpOnly = JS cannot access it → safer
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,               // JS cannot read
    secure: process.env.NODE_ENV === "production", // HTTPS only in prod
    sameSite: "strict",           // CSRF protection
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  });

  sendSuccess(res, "Logged in successfully", {
    accessToken,  // sent in response body
    user,
  });
});

// ─────────────────────────────────────────
// REFRESH TOKEN
// ─────────────────────────────────────────
export const refresh = asyncHandler(async (req, res) => {
  // get refresh token from httpOnly cookie
  const token = req.cookies?.refreshToken;

  if (!token) {
    throw new UnauthorizedError(
      "No refresh token — please login again"
    );
  }

  const { accessToken } = await authService.refreshToken(token);

  sendSuccess(res, "Token refreshed successfully", { accessToken });
});

// ─────────────────────────────────────────
// LOGOUT
// ─────────────────────────────────────────
export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;

  if (token) {
    await authService.logout(token);
  }

  // clear cookie
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });

  sendSuccess(res, "Logged out successfully", null);
});

// ─────────────────────────────────────────
// LOGOUT ALL DEVICES
// ─────────────────────────────────────────
export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user!.id);

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });

  sendSuccess(res, "Logged out from all devices successfully", null);
});

// ─────────────────────────────────────────
// FORGOT PASSWORD
// ─────────────────────────────────────────
export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body);

  // always return same message
  // even if email not found — security
  sendSuccess(
    res,
    "If an account exists with this email, a password reset link has been sent",
    null
  );
});

// ─────────────────────────────────────────
// RESET PASSWORD
// ─────────────────────────────────────────
export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  sendSuccess(res, "Password reset successfully — please login", null);
});