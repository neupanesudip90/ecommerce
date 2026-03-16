// src/lib/mailer.ts

import nodemailer from "nodemailer";

// ─────────────────────────────────────────
// CREATE TRANSPORTER
// ─────────────────────────────────────────
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// ─────────────────────────────────────────
// VERIFY CONNECTION
// ─────────────────────────────────────────
export const verifyEmailConnection = async (): Promise<void> => {
  try {
    await transporter.verify();
    console.log("✅ Email service connected successfully");
  } catch (error) {
    console.error("❌ Email service connection failed:", error);
  }
};

// ─────────────────────────────────────────
// SEND VERIFICATION EMAIL
// ─────────────────────────────────────────
export const sendVerificationEmail = async (
  to: string,
  name: string,
  token: string,
): Promise<void> => {
  const verificationUrl = `${process.env.CLIENT_URL}/verify-email?token=${token}`;

  try {
    const info = await transporter.sendMail({
      from: `"Ecobazar" <${process.env.SMTP_USER}>`,
      to,
      subject: "Verify your email address",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Welcome to Ecobazar, ${name}!</h2>
          <p>Please verify your email address by clicking the link below:</p>
          
            href="${verificationUrl}"
            style="
              background-color: #4CAF50;
              color: white;
              padding: 12px 24px;
              text-decoration: none;
              border-radius: 4px;
              display: inline-block;
            "
          >
            Verify Email
          </a>
          <p style="margin-top: 16px;">This link expires in 24 hours.</p>
          <p>If you did not create an account, please ignore this email.</p>
        </div>
      `,
    });

    console.log("✅ Verification email sent:", info.messageId);
  } catch (error) {
    console.error("❌ Verification email failed:", error);
    throw error;
  }
};

// ─────────────────────────────────────────
// SEND PASSWORD RESET EMAIL
// ─────────────────────────────────────────
export const sendPasswordResetEmail = async (
  to: string,
  name: string,
  token: string,
): Promise<void> => {
  const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${token}`;

  try {
    await transporter.sendMail({
      from: `"Ecobazar" <${process.env.SMTP_USER}>`,
      to,
      subject: "Reset your password",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Password Reset Request</h2>
          <p>Hi ${name},</p>
          <p>Click the link below to reset your password:</p>
          
            href="${resetUrl}"
            style="
              background-color: #2196F3;
              color: white;
              padding: 12px 24px;
              text-decoration: none;
              border-radius: 4px;
              display: inline-block;
            "
          >
            Reset Password
          </a>
          <p style="margin-top: 16px;">This link expires in 1 hour.</p>
          <p>If you did not request a password reset, please ignore this email.</p>
        </div>
      `,
    });

    console.log("✅ Password reset email sent");
  } catch (error) {
    console.error("❌ Password reset email failed:", error);
    throw error;
  }
};

// ─────────────────────────────────────────
// ORDER ITEM TYPE
// ─────────────────────────────────────────
interface OrderItemEmail {
  productName: string;
  variantSku: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: unknown;
  totalPrice: unknown;
}

// ─────────────────────────────────────────
// SEND ORDER CONFIRMATION EMAIL
// ─────────────────────────────────────────
export const sendOrderConfirmationEmail = async (
  to: string,
  name: string,
  order: {
    id: string;
    total: unknown;
    subtotal: unknown;
    discountAmount: unknown;
    taxAmount: unknown;
    shippingAmount: unknown;
    couponCode: string | null;
    items: OrderItemEmail[];
  },
): Promise<void> => {
  // build items table rows
  const itemsHtml = order.items
    .map(
      (item) => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">
            <strong>${item.productName}</strong><br/>
            <small style="color: #666;">
              SKU: ${item.variantSku} |
              Size: ${item.size} |
              Color: ${item.color}
            </small>
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">
            ${item.quantity}
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">
            NPR ${item.unitPrice}
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">
            NPR ${item.totalPrice}
          </td>
        </tr>
      `,
    )
    .join("");

  // short order id for display
  const shortOrderId = order.id.slice(0, 8).toUpperCase();

  try {
    await transporter.sendMail({
      from: `"Ecobazar" <${process.env.SMTP_USER}>`,
      to,
      subject: `Order Confirmed — #${shortOrderId}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">

          <div style="background-color: #4CAF50; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0;">Order Confirmed!</h1>
          </div>

          <div style="padding: 20px;">
            <p>Hi <strong>${name}</strong>,</p>
            <p>
              Thank you for your order. Your payment has been received
              and your order is being processed.
            </p>

            <p>
              <strong>Order ID:</strong> #${shortOrderId}
            </p>

            <!-- ORDER ITEMS TABLE -->
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <thead>
                <tr style="background-color: #f5f5f5;">
                  <th style="padding: 10px; text-align: left;">Product</th>
                  <th style="padding: 10px; text-align: center;">Qty</th>
                  <th style="padding: 10px; text-align: right;">Price</th>
                  <th style="padding: 10px; text-align: right;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>

            <!-- PRICING BREAKDOWN -->
            <table style="width: 100%; margin-top: 10px;">
              <tr>
                <td style="padding: 4px;">Subtotal</td>
                <td style="padding: 4px; text-align: right;">
                  NPR ${order.subtotal}
                </td>
              </tr>

              ${
                order.couponCode
                  ? `
                <tr>
                  <td style="padding: 4px; color: #4CAF50;">
                    Discount (${order.couponCode})
                  </td>
                  <td style="padding: 4px; text-align: right; color: #4CAF50;">
                    - NPR ${order.discountAmount}
                  </td>
                </tr>
                `
                  : ""
              }

              <tr>
                <td style="padding: 4px;">Tax</td>
                <td style="padding: 4px; text-align: right;">
                  NPR ${order.taxAmount}
                </td>
              </tr>

              <tr>
                <td style="padding: 4px;">Shipping</td>
                <td style="padding: 4px; text-align: right;">
                  NPR ${order.shippingAmount}
                </td>
              </tr>

              <tr style="font-weight: bold; font-size: 16px; border-top: 2px solid #333;">
                <td style="padding: 8px;">Total</td>
                <td style="padding: 8px; text-align: right;">
                  NPR ${order.total}
                </td>
              </tr>
            </table>

            <p style="margin-top: 20px; color: #666;">
              We will notify you when your order ships.
            </p>

            <p style="color: #666;">
              If you have any questions, please contact our support team.
            </p>
          </div>

          <div style="background-color: #f5f5f5; padding: 16px; text-align: center;">
            <p style="margin: 0; color: #666; font-size: 12px;">
              © 2024 Ecobazar. All rights reserved.
            </p>
          </div>

        </div>
      `,
    });

    console.log(`✅ Order confirmation email sent for order #${shortOrderId}`);
  } catch (error) {
    console.error("❌ Order confirmation email failed:", error);
    // don't throw — email failure should not break order flow
    // order is already confirmed — email is secondary
  }
};


// / ─────────────────────────────────────────
// SHIPMENT EMAIL TYPE
// ─────────────────────────────────────────
interface ShipmentEmailData {
  orderId:           string;
  carrier:           string;
  trackingNumber:    string;
  trackingUrl?:      string;
  estimatedDelivery?: Date;
  status:            string;
}

// ─────────────────────────────────────────
// SEND SHIPMENT EMAIL
// ─────────────────────────────────────────
export const sendShipmentEmail = async (
  to: string,
  name: string,
  data: ShipmentEmailData
): Promise<void> => {
  const shortOrderId = data.orderId.slice(0, 8).toUpperCase();

  // build status specific content
  const statusContent: Record<string, {
    subject: string;
    heading: string;
    color:   string;
    message: string;
  }> = {
    PREPARING: {
      subject: `Your order #${shortOrderId} is being prepared`,
      heading: "Order Being Prepared 📦",
      color:   "#FF9800",
      message: "Great news! Your order is being prepared for shipment.",
    },
    SHIPPED: {
      subject: `Your order #${shortOrderId} has been shipped!`,
      heading: "Order Shipped! 🚚",
      color:   "#2196F3",
      message: "Your order is on its way!",
    },
    OUT_FOR_DELIVERY: {
      subject: `Your order #${shortOrderId} is out for delivery!`,
      heading: "Out for Delivery! 🏃",
      color:   "#9C27B0",
      message: "Your order is out for delivery — expect it today!",
    },
    DELIVERED: {
      subject: `Your order #${shortOrderId} has been delivered!`,
      heading: "Order Delivered! ✅",
      color:   "#4CAF50",
      message: "Your order has been delivered. Enjoy your purchase!",
    },
  };

  const content = statusContent[data.status] || {
    subject: `Order #${shortOrderId} update`,
    heading: "Order Update",
    color:   "#607D8B",
    message: `Your order status has been updated to ${data.status}`,
  };

  try {
    await transporter.sendMail({
      from:    `"Ecobazar" <${process.env.SMTP_USER}>`,
      to,
      subject: content.subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">

          <div style="background-color: ${content.color}; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0;">${content.heading}</h1>
          </div>

          <div style="padding: 20px;">
            <p>Hi <strong>${name}</strong>,</p>
            <p>${content.message}</p>

            <div style="background: #f5f5f5; padding: 16px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 4px 0;">
                <strong>Order ID:</strong> #${shortOrderId}
              </p>
              <p style="margin: 4px 0;">
                <strong>Carrier:</strong> ${data.carrier}
              </p>
              <p style="margin: 4px 0;">
                <strong>Tracking Number:</strong> ${data.trackingNumber}
              </p>
              ${
                data.estimatedDelivery
                  ? `
                <p style="margin: 4px 0;">
                  <strong>Estimated Delivery:</strong>
                  ${new Date(data.estimatedDelivery).toLocaleDateString()}
                </p>
              `
                  : ""
              }
            </div>

            ${
              data.trackingUrl
                ? `
              
                href="${data.trackingUrl}"
                style="
                  background-color: ${content.color};
                  color: white;
                  padding: 12px 24px;
                  text-decoration: none;
                  border-radius: 4px;
                  display: inline-block;
                "
              >
                Track Your Order
              </a>
            `
                : ""
            }

            <p style="margin-top: 20px; color: #666;">
              If you have any questions please contact our support.
            </p>
          </div>

          <div style="background-color: #f5f5f5; padding: 16px; text-align: center;">
            <p style="margin: 0; color: #666; font-size: 12px;">
              © 2024 Ecobazar. All rights reserved.
            </p>
          </div>

        </div>
      `,
    });

    console.log(
      `✅ Shipment email sent — Order #${shortOrderId} — Status: ${data.status}`
    );
  } catch (error) {
    console.error("❌ Shipment email failed:", error);
    // dont throw — email failure should not break shipment flow
  }
};