import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { prisma } from "../../config/db.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../lib/token.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "../../lib/mailer.js";
import {
  ConflictError,
  UnauthorizedError,
  BadRequestError,
} from "../../utils/apiError.js";
import type {
  SignupInput,
  LoginInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from "./auth.schema.js";

// ─────────────────────────────────────────
// SIGNUP
// ─────────────────────────────────────────
export const signup = async (data: SignupInput) => {
  const { name, email, password, phone } = data;

  // check email already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new ConflictError(
      "Email already registered — please login or use a different email",
    );
  }

  // hash password — never store plain text
  const passwordHash = await bcrypt.hash(password, 12);
  // 12 = salt rounds — higher = more secure but slower
  // 12 is industry standard balance

  // generate email verification token
  const verificationToken = crypto.randomBytes(32).toString("hex");
  const verificationTokenExpiry = new Date(
    Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  );

  // create user and auth provider in one transaction
  // both succeed or both fail — no partial data
  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name,
        email,
        phone,
        isVerified: false,
        authProviders: {
          create: {
            provider: "EMAIL",
            passwordHash,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isVerified: true,
      },
    });

    // store verification token in session table temporarily
    await tx.session.create({
      data: {
        userId: newUser.id,
        token: verificationToken,
        expiresAt: verificationTokenExpiry,
        deviceInfo: "email-verification",
      },
    });

    return newUser;
  });

  // send verification email
  await sendVerificationEmail(email, name, verificationToken);

  return user;
};

// ─────────────────────────────────────────
// VERIFY EMAIL
// ─────────────────────────────────────────
export const verifyEmail = async (token: string) => {
  // find the verification session
  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session) {
    throw new BadRequestError("Invalid verification token");
  }

  if (session.expiresAt < new Date()) {
    // delete expired token
    await prisma.session.delete({ where: { token } });
    throw new BadRequestError(
      "Verification token has expired — please request a new one",
    );
  }

  if (session.deviceInfo !== "email-verification") {
    throw new BadRequestError("Invalid verification token");
  }

  // verify user and delete token in one transaction
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: session.userId },
      data: { isVerified: true },
    });

    await tx.session.delete({ where: { token } });
  });

  return { message: "Email verified successfully" };
};

// ─────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────
export const login = async (
  data: LoginInput,
  deviceInfo?: string,
  ipAddress?: string,
) => {
  const { email, password } = data;

  // find user with auth provider
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      authProviders: {
        where: { provider: "EMAIL" },
      },
    },
  });

  // user not found
  if (!user) {
    // don't say "email not found" — security risk
    // attacker can enumerate emails
    throw new UnauthorizedError("Invalid email or password");
  }

  // check user has email auth provider
  const emailProvider = user.authProviders[0];
  if (!emailProvider || !emailProvider.passwordHash) {
    throw new UnauthorizedError(
      "This account uses Google login — please login with Google",
    );
  }

  // verify password
  const isPasswordValid = await bcrypt.compare(
    password,
    emailProvider.passwordHash,
  );

  if (!isPasswordValid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  // check account is active
  if (!user.isActive) {
    throw new UnauthorizedError(
      "Your account has been deactivated — please contact support",
    );
  }

  // check email is verified
  if (!user.isVerified) {
    throw new UnauthorizedError(
      "Please verify your email address before logging in",
    );
  }

  // generate tokens
  const accessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  const refreshToken = signRefreshToken({ userId: user.id });

  // save refresh token as session
  await prisma.session.create({
    data: {
      userId: user.id,
      token: refreshToken,
      deviceInfo: deviceInfo || "unknown",
      ipAddress: ipAddress || "unknown",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    },
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
    },
  };
};

// ─────────────────────────────────────────
// REFRESH TOKEN
// get new access token using refresh token
// ─────────────────────────────────────────
export const refreshToken = async (token: string) => {
  // verify refresh token signature
  verifyRefreshToken(token);

  // check session exists in DB
  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session) {
    throw new UnauthorizedError("Invalid session — please login again");
  }

  // check session not expired
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { token } });
    throw new UnauthorizedError("Session expired — please login again");
  }

  // check user still active
  if (!session.user.isActive) {
    throw new UnauthorizedError(
      "Your account has been deactivated — please contact support",
    );
  }

  // generate new access token
  const accessToken = signAccessToken({
    userId: session.user.id,
    email: session.user.email,
    role: session.user.role,
  });

  return { accessToken };
};

// ─────────────────────────────────────────
// LOGOUT
// ─────────────────────────────────────────
export const logout = async (token: string) => {
  // delete session from DB
  // token is now invalid even if not expired
  await prisma.session.deleteMany({
    where: { token },
  });
};

// ─────────────────────────────────────────
// LOGOUT ALL DEVICES
// ─────────────────────────────────────────
export const logoutAll = async (userId: string) => {
  // delete ALL sessions for this user
  await prisma.session.deleteMany({
    where: { userId },
  });
};

// ─────────────────────────────────────────
// FORGOT PASSWORD
// ─────────────────────────────────────────
export const forgotPassword = async (data: ForgotPasswordInput) => {
  const { email } = data;

  const user = await prisma.user.findUnique({
    where: { email },
  });

  // always return success even if email not found
  // prevents email enumeration attack
  if (!user) return;

  // generate reset token
  const resetToken = crypto.randomBytes(32).toString("hex");
  const resetTokenExpiry = new Date(
    Date.now() + 60 * 60 * 1000, // 1 hour
  );

  // store reset token as session
  await prisma.session.create({
    data: {
      userId: user.id,
      token: resetToken,
      expiresAt: resetTokenExpiry,
      deviceInfo: "password-reset",
    },
  });

  // send reset email
  await sendPasswordResetEmail(email, user.name, resetToken);
};

// ─────────────────────────────────────────
// RESET PASSWORD
// ─────────────────────────────────────────
export const resetPassword = async (data: ResetPasswordInput) => {
  const { token, password } = data;

  // find reset session
  const session = await prisma.session.findUnique({
    where: { token },
  });

  if (session?.deviceInfo !== "password-reset") {
    throw new BadRequestError("Invalid or expired reset token");
  }

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { token } });
    throw new BadRequestError(
      "Reset token has expired — please request a new one",
    );
  }

  // hash new password
  const passwordHash = await bcrypt.hash(password, 12);

  // update password and delete reset token in one transaction
  await prisma.$transaction(async (tx) => {
    // update password
    await tx.authProvider.update({
      where: {
        userId_provider: {
          userId: session.userId,
          provider: "EMAIL",
        },
      },
      data: { passwordHash },
    });

    // delete reset token
    await tx.session.delete({ where: { token } });

    // logout all other devices for security
    await tx.session.deleteMany({
      where: {
        userId: session.userId,
        deviceInfo: { not: "password-reset" },
      },
    });
  });
};
