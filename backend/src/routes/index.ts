// src/routes/index.ts

import { Router } from "express";
import categoryRoutes from "../modules/category/category.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import brandRoutes from "../modules/brand/brand.routes.js";
import productRoutes from "../modules/product/product.routes.js";
import uploadRoutes from "../modules/upload/upload.routes.js";
import variantRoutes from "../modules/variant/variant.routes.js";
import inventoryRoutes from "../modules/inventory/inventory.routes.js";
import userRoutes from "../modules/user/user.routes.js";
import cartRoutes from "../modules/cart/cart.routes.js";
import orderRoutes from "../modules/order/order.routes.js";
import couponRoutes from "../modules/coupon/coupon.routes.js";
import paymentRoutes from "../modules/payment/payment.routes.js";
import shipmentRoutes from "../modules/shipment/shipment.routes.js";

const router = Router();


router.use("/categories", categoryRoutes);
router.use("/auth", authRoutes);
router.use("/brands", brandRoutes);
router.use("/products", productRoutes);
router.use("/upload", uploadRoutes);
router.use("/variants",   variantRoutes);
router.use("/inventory",  inventoryRoutes);
router.use("/users",      userRoutes);
router.use("/cart",       cartRoutes);
router.use("/orders",     orderRoutes);
router.use("/coupons",    couponRoutes);
router.use("/payments", paymentRoutes);
router.use("/shipments", shipmentRoutes);


export default router;