import bcrypt from "bcrypt";

import { createError } from "../../utils/error";
import { User } from "../user/user.model";
import * as userService from "../user/user.service";
import { IProfile, IUser } from "../user/user.types";

import { LoginRequest, SignupRequest } from "./auth.types";

export const login = async (loginData: LoginRequest) => {
  const { email, password } = loginData;

  // Find user by email
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw createError(401, "Invalid email or password");
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw createError(401, "Invalid email or password");
  }

  // Check if user is active
  if (user.status !== "active") {
    throw createError(403, "Account is not active");
  }

  // Return user without password
  const userObj = user.toObject();
  delete userObj.password;
  return userObj;
};

export const signup = async (signupData: SignupRequest) => {
  const { email, password, name, phone } = signupData;

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Prepare user data
  const userData: Partial<IUser> = {
    email,
    password: hashedPassword,
    authProvider: "email",
    role: "customer",
  };

  // Prepare profile data
  const profileData: Partial<IProfile> = {
    name,
    addresses: [],
  };

  // Create user with profile and optional phone
  const result = await userService.createUser(
    userData,
    profileData,
    phone
      ? {
          number: phone.number,
          countryCode: phone.countryCode,
          isWhatsappConnected: false,
          isWhatsappEnabled: false,
          isSmsEnabled: false,
        }
      : undefined
  );

  // Return user without password
  const userObj = result.user.toObject();
  delete userObj.password;
  return {
    user: userObj,
    profile: result.profile,
    phone: result.phone,
  };
};
