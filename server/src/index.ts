import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db";
import initializeFirebaseAdmin from "./config/firebaseAdmin";
import authRoutes from "./routes/auth.routes";
import protectedRoutes from "./routes/protected.routes";
import http from "http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import cartRoutes from "./routes/cart.routes";
import couponRoutes from "./routes/coupon.routes";
import chefRoutes from "./routes/chef.routes";
import chefCategoryRoutes from "./routes/chefCategory.routes";
import orderRoutes from "./routes/orders.routes";
import paymentRoutes from "./routes/payments.routes";
import bannerRoutes from "./routes/banner.routes";
import websiteMessageRoutes from "./routes/websiteMessage.routes";
import assistantRoutes from "./routes/assistant.routes";
import fcmRoutes from "./routes/fcm.routes";
import adminNotificationsRoutes from "./routes/adminNotifications.routes";
import { setSocketServer } from "./utils/socket";
import User from "./models/User";
import { processOrderAlarmSchedules } from "./utils/orderNotifications";
import {
  migrateExistingNotificationExpiry,
  processExpiredAdminNotifications,
  removeLegacyNotificationTTLIndex,
} from "./utils/adminNotificationCleanup";


dotenv.config();

// Initialize Firebase Admin before starting the server.
initializeFirebaseAdmin();

const app = express();
const server = http.createServer(app);

export const io = new Server(server, { cors: { origin: "*" } });
setSocketServer(io);

// Authenticate Socket.IO clients when they provide a KatBox JWT.
// Existing non-role notification clients remain compatible with the
// legacy `join` event while the Chef app uses authenticated room joining.
io.use(async (socket, next) => {
  try {
    const rawToken = socket.handshake.auth?.token;
    const appId = socket.handshake.auth?.appId;
    if (!rawToken) {
      if (appId === "com.katbox.admin") return next(new Error("Admin authentication required"));
      return next();
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) return next(new Error("Server authentication configuration is incomplete"));
    const decoded = jwt.verify(String(rawToken), secret) as jwt.JwtPayload;
    const userId = decoded.userId;
    if (typeof userId !== "string") return next(new Error("Invalid authentication identity"));
    socket.data.userId = userId;
    const user = await User.findById(userId).select("isAdmin isChef").lean();
    if (!user) return next(new Error("Authenticated user not found"));
    socket.data.isAdmin = user.isAdmin === true;
    socket.data.isChef = user?.isChef === true;
    if (appId === "com.katbox.admin" && socket.data.isAdmin !== true) {
      return next(new Error("Admin access required"));
    }
    return next();
  } catch {
    return next(new Error("Invalid or expired token"));
  }
});

app.use(cors());
// Razorpay webhook signature validation needs the exact raw bytes. Mount this
// parser before express.json() so the webhook body is not transformed.
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/auth", authRoutes);
app.use("/protected", protectedRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/coupon", couponRoutes);
app.use("/api/chefs", chefRoutes);
app.use("/api/chef-categories", chefCategoryRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/messages", websiteMessageRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/fcm", fcmRoutes);
app.use("/api/admin-notifications", adminNotificationsRoutes);

// Keep the existing order alarm worker and its schedule unchanged.
const orderAlarmWorker = setInterval(() => {
  void processOrderAlarmSchedules().catch((error) => {
    console.error("[FCM alarm worker] Unhandled worker error:", error);
  });
}, 5_000);
orderAlarmWorker.unref?.();

// Start notification retention only after MongoDB is connected. Remove the old
// TTL index first so expired documents remain available until Cloudinary cleanup
// has succeeded. The worker retries failed Cloudinary deletions every minute.
void connectDB()
  .then(async () => {
    await removeLegacyNotificationTTLIndex();
    await migrateExistingNotificationExpiry();
    await processExpiredAdminNotifications().catch((error) => {
      console.error("[Notification cleanup] Initial cleanup failed:", error);
    });

    const notificationCleanupWorker = setInterval(() => {
      void processExpiredAdminNotifications().catch((error) => {
        console.error("[Notification cleanup] Worker failed:", error);
      });
    }, 60_000);
    notificationCleanupWorker.unref?.();
  })
  .catch((error) => {
    console.error("[Database] Connection or notification cleanup initialization failed:", error);
  });

app.route("/health")
  .get((_req, res) => res.status(200).json({ status: "OK" }))
  .head((_req, res) => res.status(200).end());

io.on("connection", (socket) => {
  console.log("⚡ Client connected:", socket.id);
  // A JWT-authenticated socket is automatically restricted to its own room.
  if (socket.data.userId) socket.join(String(socket.data.userId));

  // Legacy join support for existing order-notification clients.
  socket.on("join", (userId) => {
    if (socket.data.userId && String(userId) !== String(socket.data.userId)) return;
    if (!socket.data.userId) socket.join(String(userId));
    console.log("User joined room:", userId);
  });
  socket.on("disconnect", () => console.log("Client disconnected"));
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
