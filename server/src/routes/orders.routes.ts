import { Router } from "express";
import multer from "multer";
import {
  createOrder,
  getOrderById,
  getMyOrders,
  getChefOrders,
  getAllOrders,
  updateOrderStatus,
  updateScheduleStatus,
  pauseOrderDelivery,
  unpauseOrderDelivery,
  rescheduleOrderDelivery,
  extendOrderTimer,
  submitOrderFeedback,
  cancelOrderByCustomer,
  processRefund,
} from "../controllers/orders.controller";
import { protect } from "../middleware/auth.middleware";
import { requireAdmin } from "../middleware/requireAdmin";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

/* ─────────────────────────────────────────────────────────────────
   UPCOMING DELIVERIES / PER-DATE STATUS FLOW

   MealBox orders persist upcomingDeliveries and matching deliverySchedules.
   Each schedule owns its date and status. Razorpay payment verification is
   handled only by the protected payments verification endpoint.

   RAZORPAY PAYMENT FLOW
   1. POST /create saves the KatBox order in MongoDB as Payment Pending.
   2. POST /api/payments/create-order creates a Razorpay order for the
      server-calculated advance or full amount saved on that KatBox order.
   3. POST /api/payments/verify verifies the signature and captured amount,
      updates the same MongoDB order, and notifies the assigned chef.

   COD orders (backend-supported for all service types) are created directly
   as confirmed orders with the full amount outstanding for collection on
   delivery. The current customer checkout intentionally disables the COD UI.

   Do not add the old /:orderId/verify-advance endpoint here.
   ───────────────────────────────────────────────────────────────── */

// Create the KatBox order using JSON only. Manual payment screenshot
// uploads are no longer accepted; feedback image uploads remain supported.
router.post("/create", protect, createOrder);

router.get("/my-orders", protect, getMyOrders);
router.get("/chef-orders", protect, getChefOrders);
router.get("/all", protect, requireAdmin, getAllOrders);
router.get("/admin/orders", protect, requireAdmin, getAllOrders);

// Customer-initiated cancellation.
router.patch("/:orderId/cancel", protect, cancelOrderByCustomer);

// Admin-only refund processor.
router.patch("/:orderId/refund", protect, processRefund);

// Whole-order status update.
router.patch("/:orderId/status", protect, updateOrderStatus);

// Per-delivery-date status update.
router.patch("/:orderId/schedule-status", protect, updateScheduleStatus);

router.patch("/:orderId/extend-timer", protect, extendOrderTimer);

// Customer-facing per-date mealbox scheduling actions.
router.patch("/:orderId/pause", protect, pauseOrderDelivery);
router.patch("/:orderId/unpause", protect, unpauseOrderDelivery);
router.patch("/:orderId/reschedule", protect, rescheduleOrderDelivery);

// Customer feedback with up to five uploaded images.
router.post(
  "/:orderId/feedback",
  protect,
  upload.array("images", 5),
  submitOrderFeedback,
);

// Fetch one order. Kept in its existing position/behavior for compatibility.
router.get("/:orderId", getOrderById);

export default router;
