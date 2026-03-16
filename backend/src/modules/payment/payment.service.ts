// src/modules/payment/payment.service.ts

import { prisma } from "../../config/db.js";
import {
  NotFoundError,
  BadRequestError,
  ServiceUnavailableError,
} from "../../utils/apiError.js";
import {
  createPaymentIntent,
  retrievePaymentIntent,
  createRefund,
} from "../../lib/stripe.js";
import { sendOrderConfirmationEmail } from "../../lib/mailer.js";
import type {
  InitiatePaymentInput,
  VerifyPaymentInput,
  GetPaymentsInput,
} from "./payment.schema.js";

// ─────────────────────────────────────────
// INITIATE PAYMENT
// creates Stripe payment intent
// returns clientSecret for frontend
// ─────────────────────────────────────────
export const initiatePayment = async (
  userId: string,
  data: InitiatePaymentInput,
) => {
  // ─────────────────────────────────────
  // GET ORDER
  // ─────────────────────────────────────
  const order = await prisma.order.findUnique({
    where: { id: data.orderId },
    include: {
      payment: true,
      user: {
        select: {
          name: true,
          email: true,
          phone: true,
        },
      },
    },
  });

  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (order.userId !== userId) {
    throw new NotFoundError("Order not found");
  }

  // ─────────────────────────────────────
  // VALIDATE ORDER STATE
  // ─────────────────────────────────────
  if (order.status !== "PENDING") {
    throw new BadRequestError(
      `Order cannot be paid — current status is ${order.status}`,
    );
  }

  if (!order.payment) {
    throw new BadRequestError("Payment record not found for this order");
  }

  if (order.payment.status === "SUCCESS") {
    throw new BadRequestError("This order has already been paid");
  }

  if (order.payment.method === "CASH_ON_DELIVERY") {
    throw new BadRequestError(
      "Cash on delivery orders do not require online payment",
    );
  }

  // ─────────────────────────────────────
  // CREATE STRIPE PAYMENT INTENT
  // Stripe works with smallest unit
  // USD → cents (1 USD = 100 cents)
  // NPR → paisa (1 NPR = 100 paisa)
  // ─────────────────────────────────────
  const amountInSmallestUnit = Math.round(Number(order.total) * 100);

  try {
    const { clientSecret, paymentIntentId } = await createPaymentIntent(
      amountInSmallestUnit,
      "usd", // change to "npr" when using Nepal currency
      order.id,
      order.user.email,
    );

    // save paymentIntentId to payment record
    await prisma.payment.update({
      where: { orderId: order.id },
      data: {
        gatewayOrderId: paymentIntentId,
        gateway: "stripe",
      },
    });

    return {
      clientSecret,
      paymentIntentId,
      amount: Number(order.total),
      currency: "usd",
      orderId: order.id,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
    };
  } catch (error) {
    console.error("Stripe initiate error:", error);
    throw new ServiceUnavailableError(
      "Payment service unavailable — please try again",
    );
  }
};

// ─────────────────────────────────────────
// VERIFY PAYMENT
// called after frontend confirms payment
// ─────────────────────────────────────────
export const verifyPayment = async (
  userId: string,
  data: VerifyPaymentInput,
) => {
  // ─────────────────────────────────────
  // GET ORDER
  // ─────────────────────────────────────
  const order = await prisma.order.findUnique({
    where: { id: data.orderId },
    include: { payment: true },
  });

  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (order.userId !== userId) {
    throw new NotFoundError("Order not found");
  }

  if (!order.payment) {
    throw new BadRequestError("Payment record not found");
  }

  if (order.payment.status === "SUCCESS") {
    throw new BadRequestError("Payment already verified");
  }

  // ─────────────────────────────────────
  // VERIFY WITH STRIPE
  // ─────────────────────────────────────
  let paymentIntent;

  try {
    paymentIntent = await retrievePaymentIntent(data.paymentIntentId);
  } catch {
    throw new ServiceUnavailableError(
      "Could not verify payment — please contact support",
    );
  }

  // ─────────────────────────────────────
  // HANDLE PAYMENT STATUS
  // ─────────────────────────────────────
  if (paymentIntent.status === "succeeded") {
    // ─────────────────────────────────
    // PAYMENT SUCCESS
    // ─────────────────────────────────
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status: "SUCCESS",
          gatewayPaymentId: paymentIntent.id,
          paidAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: "CONFIRMED" },
      });

      await tx.orderStatusLog.create({
        data: {
          orderId: order.id,
          status: "CONFIRMED",
          note: `Payment confirmed via Stripe — ${paymentIntent.id}`,
        },
      });
    });

    // send confirmation email
    const fullOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: {
        items: true,
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    if (fullOrder) {
      await sendOrderConfirmationEmail(
        fullOrder.user.email,
        fullOrder.user.name,
        fullOrder,
      );
    }

    return {
      success: true,
      message: "Payment successful — your order is confirmed",
      status: "SUCCESS",
      transactionId: paymentIntent.id,
    };
  }

  if (
    paymentIntent.status === "canceled" ||
    paymentIntent.status === "requires_payment_method"
  ) {
    // ─────────────────────────────────
    // PAYMENT FAILED
    // ─────────────────────────────────
    await prisma.payment.update({
      where: { orderId: order.id },
      data: {
        status: "FAILED",
        failureReason: paymentIntent.status,
      },
    });

    throw new BadRequestError(
      "Payment failed — please try again with a different payment method",
    );
  }

  // payment still processing
  return {
    success: false,
    message: "Payment is being processed — please wait",
    status: paymentIntent.status,
  };
};

// ─────────────────────────────────────────
// HANDLE STRIPE WEBHOOK
// stripe sends events to this endpoint
// confirms payment on server side
// ─────────────────────────────────────────
export const handleWebhook = async (payload: Buffer, signature: string) => {
  const { constructWebhookEvent } = await import("../../lib/stripe.js");

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not defined");
  }

  // verify webhook came from Stripe
  let event;
  try {
    event = constructWebhookEvent(payload, signature, webhookSecret);
  } catch (error) {
    throw new BadRequestError(`Webhook signature verification failed`);
  }

  // handle different event types
  switch (event.type) {
    // ─────────────────────────────────
    // PAYMENT SUCCEEDED
    // ─────────────────────────────────
    case "payment_intent.succeeded": {
      const paymentIntent = event.data.object;
      const orderId = paymentIntent.metadata?.orderId;

      if (!orderId) break;

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          payment: true,
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

      if (!order || order.payment?.status === "SUCCESS") break;

      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { orderId },
          data: {
            status: "SUCCESS",
            gatewayPaymentId: paymentIntent.id,
            paidAt: new Date(),
          },
        });

        await tx.order.update({
          where: { id: orderId },
          data: { status: "CONFIRMED" },
        });

        await tx.orderStatusLog.create({
          data: {
            orderId,
            status: "CONFIRMED",
            note: `Webhook: Payment confirmed — ${paymentIntent.id}`,
          },
        });
      });

      // send confirmation email
      const fullOrder = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (fullOrder && order.user) {
        await sendOrderConfirmationEmail(
          order.user.email,
          order.user.name,
          fullOrder,
        );
      }

      console.log(`✅ Webhook: Order ${orderId} confirmed`);
      break;
    }

    // ─────────────────────────────────
    // PAYMENT FAILED
    // ─────────────────────────────────
    case "payment_intent.payment_failed": {
      const paymentIntent = event.data.object;
      const orderId = paymentIntent.metadata?.orderId;

      if (!orderId) break;

      await prisma.payment.update({
        where: { orderId },
        data: {
          status: "FAILED",
          failureReason: paymentIntent.last_payment_error?.message,
        },
      });

      console.log(`❌ Webhook: Payment failed for order ${orderId}`);
      break;
    }

    // ─────────────────────────────────
    // CHARGE REFUNDED
    // ─────────────────────────────────
    case "charge.refunded": {
      const charge = event.data.object;
      const intentId = charge.payment_intent as string;

      if (!intentId) break;

      const payment = await prisma.payment.findFirst({
        where: { gatewayPaymentId: intentId },
      });

      if (!payment) break;

      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "REFUNDED" },
        });

        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: "REFUNDED" },
        });

        await tx.orderStatusLog.create({
          data: {
            orderId: payment.orderId,
            status: "REFUNDED",
            note: "Webhook: Refund processed via Stripe",
          },
        });
      });

      console.log(`✅ Webhook: Refund processed for order ${payment.orderId}`);
      break;
    }

    default:
      console.log(`Unhandled webhook event: ${event.type}`);
  }
};

// ─────────────────────────────────────────
// CONFIRM COD ORDER
// ─────────────────────────────────────────
export const confirmCOD = async (userId: string, orderId: string) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });

  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (order.userId !== userId) {
    throw new NotFoundError("Order not found");
  }

  if (order.payment?.method !== "CASH_ON_DELIVERY") {
    throw new BadRequestError("This order is not a cash on delivery order");
  }

  if (order.status !== "PENDING") {
    throw new BadRequestError(`Order is already ${order.status}`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: { status: "CONFIRMED" },
    });

    await tx.orderStatusLog.create({
      data: {
        orderId,
        status: "CONFIRMED",
        note: "Cash on delivery order confirmed",
      },
    });
  });

  return {
    message: "Cash on delivery order confirmed successfully",
  };
};

// ─────────────────────────────────────────
// REFUND PAYMENT — admin
// ─────────────────────────────────────────
export const refundPayment = async (orderId: string, adminId: string) => {
  const payment = await prisma.payment.findUnique({
    where: { orderId },
    include: { order: true },
  });

  if (!payment) {
    throw new NotFoundError("Payment not found");
  }

  if (payment.status !== "SUCCESS") {
    throw new BadRequestError("Only successful payments can be refunded");
  }

  if (payment.order.status !== "RETURNED") {
    throw new BadRequestError("Order must be in RETURNED status before refund");
  }

  if (!payment.gatewayPaymentId) {
    throw new BadRequestError(
      "Payment Intent ID not found — cannot process refund",
    );
  }

  // process refund on Stripe
  try {
    await createRefund(payment.gatewayPaymentId);
  } catch {
    throw new ServiceUnavailableError(
      "Refund failed — please try again or contact Stripe support",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { orderId },
      data: { status: "REFUNDED" },
    });

    await tx.order.update({
      where: { id: orderId },
      data: { status: "REFUNDED" },
    });

    await tx.orderStatusLog.create({
      data: {
        orderId,
        status: "REFUNDED",
        note: "Refund processed via Stripe",
        changedBy: adminId,
      },
    });
  });

  return { message: "Refund processed successfully" };
};

// ─────────────────────────────────────────
// GET PAYMENT BY ORDER
// ─────────────────────────────────────────
export const getByOrderId = async (orderId: string, userId?: string) => {
  const payment = await prisma.payment.findUnique({
    where: { orderId },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          total: true,
          userId: true,
        },
      },
    },
  });

  if (!payment) {
    throw new NotFoundError("Payment not found");
  }

  if (userId && payment.order.userId !== userId) {
    throw new NotFoundError("Payment not found");
  }

  return payment;
};

// ─────────────────────────────────────────
// GET ALL PAYMENTS — admin
// ─────────────────────────────────────────
export const getAll = async (filters: GetPaymentsInput) => {
  const { page, limit, status } = filters;
  const skip = (page - 1) * limit;

  const where = {
    ...(status && { status }),
  };

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        order: {
          select: {
            id: true,
            status: true,
            total: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    }),
    prisma.payment.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    payments,
    meta: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};
