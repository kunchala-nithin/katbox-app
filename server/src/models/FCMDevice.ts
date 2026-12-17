
import mongoose, { Document, Schema } from "mongoose";

export type FCMAppType = "customer" | "chef";
export type FCMPlatform = "android" | "ios" | "web";
export type FCMUserRole = "customer" | "admin" | "chef";

// Compatibility alias used by existing notification utilities.
export type FCMDeviceRole = FCMUserRole;

export type FCMAppId =
  | "com.katbox.app"
  | "com.katbox.chef"
  | "com.katbox.admin";

export interface IFCMDevice extends Document {
  userId: mongoose.Types.ObjectId;
  recipientName: string;
  token: string;

  // Canonical application identifier
  appId: FCMAppId;

  // Backward compatibility with the older model
  appType?: FCMAppType;

  role: FCMUserRole;
  platform: FCMPlatform;
  deviceId?: string;

  enabled: boolean;
  lastRegisteredAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

const fcmDeviceSchema = new Schema<IFCMDevice>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    recipientName: {
      type: String,
      default: "",
      trim: true,
    },

    token: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    appId: {
      type: String,
      enum: [
        "com.katbox.app",
        "com.katbox.chef",
        "com.katbox.admin",
      ],
      required: true,
    },

    // Retained temporarily for compatibility with existing code.
    appType: {
      type: String,
      enum: ["customer", "chef"],
      required: false,
    },

    role: {
      type: String,
      enum: ["customer", "admin", "chef"],
      required: true,
      index: true,
    },

    platform: {
      type: String,
      enum: ["android", "ios", "web"],
      required: true,
    },

    deviceId: {
      type: String,
      default: "",
      trim: true,
    },

    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },

    lastRegisteredAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Keep old appType registrations compatible with the new appId structure.
fcmDeviceSchema.pre("validate", function () {
  if (!this.appId && this.appType) {
    this.appId =
      this.appType === "customer"
        ? "com.katbox.app"
        : "com.katbox.chef";
  }

  if (!this.appType && this.appId) {
    if (this.appId === "com.katbox.app") {
      this.appType = "customer";
    } else if (this.appId === "com.katbox.chef") {
      this.appType = "chef";
    }
  }
});

// Device lookup indexes
fcmDeviceSchema.index({
  userId: 1,
  role: 1,
  appId: 1,
  enabled: 1,
});

fcmDeviceSchema.index({
  userId: 1,
  appType: 1,
});

const FCMDevice =
  mongoose.models.FCMDevice ||
  mongoose.model<IFCMDevice>("FCMDevice", fcmDeviceSchema);

export default FCMDevice;
