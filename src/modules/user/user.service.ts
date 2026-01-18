import { Types } from "mongoose";

import { createError } from "../../utils/error";
import { logger } from "../../utils/logger";

import { Phone, Profile, User } from "./user.model";
import { IAddress, IPhone, IProfile, IUser, UserStatus } from "./user.types";

// ----------------------------------------------------------------------
// User Operations
// ----------------------------------------------------------------------

export const createUser = async (
  userData: Partial<IUser>,
  profileData: Partial<IProfile>,
  phoneData?: Partial<IPhone>
) => {
  const existingUser = await User.findOne({
    email: userData.email,
  });

  if (existingUser) {
    throw createError(
      409,
      "User with this email already exists"
    );
  }

  // 1. Create User first to get ID
  const user = new User({
    ...userData,
    status: UserStatus.ACTIVE,
  });
  await user.save();

  // 2. Create Profile
  const profile = new Profile({
    userId: user._id,
    name: profileData.name,
    addresses: profileData.addresses || [],
  });
  await profile.save();

  // 3. Create Phone (if provided)
  let phone;
  if (phoneData) {
    phone = new Phone({
      userId: user._id,
      ...phoneData,
    });
    await phone.save();
  }

  // 4. Update User with linkages
  user.profileId = profile._id as Types.ObjectId;
  if (phone) user.phoneId = phone._id as Types.ObjectId;
  await user.save();

  return { user, profile, phone };
};


export const getUserById = async (userId: string) => {
  logger.debug("getUserById: Starting", { userId, type: typeof userId });

  try {
    // Validate userId format
    if (!userId || typeof userId !== "string") {
      logger.error("getUserById: Invalid userId format", { userId, type: typeof userId });
      throw createError(400, "Invalid user ID");
    }

    logger.debug("getUserById: Querying database", { userId });
    const user = await User.findById(userId)
      .populate("profileId")
      .populate("phoneId");
    
    logger.debug("getUserById: Query completed", {
      userId,
      found: !!user,
      hasProfileId: !!user?.profileId,
      hasPhoneId: !!user?.phoneId,
      profileIdType: user?.profileId ? typeof user.profileId : null,
      phoneIdType: user?.phoneId ? typeof user.phoneId : null,
    });
    
    if (!user) {
      logger.warn("getUserById: User not found", { userId });
      throw createError(404, "User not found");
    }
    
    logger.debug("getUserById: Converting to object", { userId });
    // Convert Mongoose document to plain object
    // This handles populated fields and avoids serialization issues
    let userObj: any;
    try {
      // Helper function to recursively convert Mongoose documents to plain objects
      const toPlainObject = (obj: any): any => {
        if (!obj || typeof obj !== 'object') {
          return obj;
        }
        
        // If it's a Mongoose document, convert it
        if (obj.toObject && typeof obj.toObject === 'function') {
          try {
            obj = obj.toObject();
          } catch {
            // If toObject fails, try JSON serialization
            return JSON.parse(JSON.stringify(obj));
          }
        }
        
        // Handle arrays
        if (Array.isArray(obj)) {
          return obj.map(item => toPlainObject(item));
        }
        
        // Handle objects
        const plain: any = {};
        for (const key in obj) {
          if (Object.prototype.hasOwnProperty.call(obj, key)) {
            // Skip internal Mongoose properties
            if (key.startsWith('_') && (key === '_id' || key === '__v')) {
              if (key === '_id') {
                plain._id = obj[key]?.toString ? obj[key].toString() : obj[key];
              } else if (key === '__v') {
                // Skip __v
              }
            } else {
              plain[key] = toPlainObject(obj[key]);
            }
          }
        }
        return plain;
      };
      
      if (user.toObject) {
        // First convert the main document
        userObj = user.toObject({ flattenMaps: true });
        // Then recursively convert any nested Mongoose documents
        userObj = toPlainObject(userObj);
        logger.debug("getUserById: Converted using toObject with recursive conversion", { userId });
      } else {
        // Fallback to JSON serialization (this handles circular refs by removing them)
        userObj = JSON.parse(JSON.stringify(user, (key, value) => {
          // Skip circular references and functions
          if (typeof value === 'function') {
            return undefined;
          }
          // Convert ObjectId to string
          if (value && value.toString && typeof value.toString === 'function' && value.constructor?.name === 'ObjectID') {
            return value.toString();
          }
          return value;
        }));
        logger.debug("getUserById: Converted using JSON serialization", { userId });
      }
      
    } catch (convertError: any) {
      logger.error("getUserById: Error converting to object", {
        userId,
        error: convertError.message,
        errorName: convertError.name,
        stack: convertError.stack,
      });
      throw createError(500, `Failed to serialize user data: ${convertError.message}`);
    }
    
    logger.debug("getUserById: Success", {
      userId,
      hasProfile: !!userObj.profileId,
      hasPhone: !!userObj.phoneId,
    });
    
    return userObj;
  } catch (error: any) {
    logger.error("getUserById: Error occurred", {
      userId,
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
        status: error.status,
      },
    });

    // If it's already a createError, re-throw it
    if (error.status) {
      throw error;
    }
    // Handle MongoDB CastError (invalid ObjectId format)
    if (error.name === "CastError" || error.message?.includes("Cast to ObjectId")) {
      logger.error("getUserById: CastError - invalid ObjectId", { userId, error: error.message });
      throw createError(400, "Invalid user ID format");
    }
    // Re-throw with more context
    logger.error("getUserById: Unexpected error", {
      userId,
      errorName: error.name,
      errorMessage: error.message,
    });
    throw createError(500, `Failed to fetch user: ${error.message || "Unknown error"}`);
  }
};

export const getUserByEmail = async (email: string) => {
  return User.findOne({ email }).populate("profileId").populate("phoneId");
};

export const updateUserStatus = async (userId: string, status: UserStatus) => {
  const user = await User.findByIdAndUpdate(userId, { status }, { new: true });
  if (!user) throw createError(404, "User not found");
  return user;
};

// ----------------------------------------------------------------------
// Profile Operations
// ----------------------------------------------------------------------

export const getProfile = async (userId: string) => {
  const profile = await Profile.findOne({ userId });
  if (!profile) throw createError(404, "Profile not found");
  return profile;
};

export const updateProfile = async (
  userId: string,
  data: Partial<IProfile>
) => {
  // Prevent updating userId or sensitive fields if any
  const { userId: _, ...updateData } = data;

  const profile = await Profile.findOneAndUpdate(
    { userId },
    { $set: updateData },
    { new: true }
  );
  if (!profile) throw createError(404, "Profile not found");
  return profile;
};

// ----------------------------------------------------------------------
// Address Operations
// ----------------------------------------------------------------------

export const addAddress = async (userId: string, address: IAddress) => {
  const profile = await getProfile(userId);

  profile.addresses.push(address);

  await profile.save();
  return profile;
};

export const updateAddressStatus = async (
  userId: string,
  addressId: string,
  isActive: boolean
) => {
  const profile = await getProfile(userId);

  const address = profile.addresses.find(
    (a: any) => a._id.toString() === addressId
  );
  if (!address) throw createError(404, "Address not found");

  address.isActive = isActive;
  await profile.save();
  return profile;
};

export const removeAddress = async (userId: string, addressId: string) => {
  const profile = await getProfile(userId);

  profile.addresses = profile.addresses.filter(
    (a: any) => a._id.toString() !== addressId
  );
  await profile.save();
  return profile;
};

// ----------------------------------------------------------------------
// Phone Operations
// ----------------------------------------------------------------------

export const setPhone = async (userId: string, phoneData: Partial<IPhone>) => {
  // Check if phone exists
  let phone = await Phone.findOne({ userId });

  if (phone) {
    Object.assign(phone, phoneData);
    await phone.save();
  } else {
    phone = new Phone({
      userId,
      ...phoneData,
    });
    await phone.save();

    // Link to user
    await User.findByIdAndUpdate(userId, { phoneId: phone._id });
  }

  return phone;
};
