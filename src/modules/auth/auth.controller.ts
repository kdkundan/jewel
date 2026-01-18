import { Request, Response } from "express";
import jwt from "jsonwebtoken";

import { appConfig } from "../../config/env";
import { asyncHandler } from "../../utils/asyncHandler";
import { response } from "../../utils/responses";

import * as authService from "./auth.service";
import { LoginRequest, SignupRequest } from "./auth.types";

// Helper to generate JWT token
const generateToken = (userId: string, email: string, role: string) => {
  return jwt.sign(
    { userId, email, role },
    appConfig.env.JWT_SECRET,
    {
      expiresIn: appConfig.env.JWT_EXPIRES_IN,
    }
  );
};

// Helper to set JWT cookie
const setAuthCookie = (res: Response, token: string) => {
  res.cookie("accessToken", token, {
    httpOnly: true,
    secure: appConfig.isProduction,
    sameSite: appConfig.isProduction ? "strict" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
  });
};

export const login = asyncHandler(async (req: Request, res: Response) => {
  const loginData: LoginRequest = req.body;

  // Validate input
  if (!loginData.email || !loginData.password) {
    return response(res, { message: "Email and password are required" }, 400);
  }

  // Authenticate user
  const user = await authService.login(loginData);

  // Generate JWT token
  const token = generateToken(
    user._id.toString(),
    user.email,
    user.role
  );

  // Set cookie
  setAuthCookie(res, token);

  // Return user data (without password)
  response(res, {
    user: {
      _id: user._id.toString(),
      email: user.email,
      role: user.role,
    },
  });
});

export const signup = asyncHandler(async (req: Request, res: Response) => {
  const signupData: SignupRequest = req.body;

  // Validate input
  if (!signupData.email || !signupData.password || !signupData.name) {
    return response(
      res,
      { message: "Email, password, and name are required" },
      400
    );
  }

  if (!signupData.name.first || !signupData.name.last) {
    return response(
      res,
      { message: "First name and last name are required" },
      400
    );
  }

  // Create user
  const result = await authService.signup(signupData);

  // Generate JWT token
  const token = generateToken(
    result.user._id.toString(),
    result.user.email,
    result.user.role
  );

  // Set cookie
  setAuthCookie(res, token);

  // Return user data (without password)
  response(
    res,
    {
      user: {
        _id: result.user._id.toString(),
        email: result.user.email,
        role: result.user.role,
      },
    },
    201
  );
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie("accessToken");
  response(res, { message: "Logged out successfully" });
});
