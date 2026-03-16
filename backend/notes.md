model Order {
  ...
  couponId   String?
  coupon     Coupon?  @relation(fields: [couponId], references: [id])
  couponCode String?  // keep snapshot too
  ...
}

// and add back relation on Coupon
model Coupon {
  ...
  orders  Order[]
  ...
}
```

---

### Everything Else Looks Good ✅
```
Category    ✅
Brand       ✅
Product     ✅
Variants    ✅
Inventory   ✅
Images      ✅
Attributes  ✅
User        ✅
Auth        ✅
Session     ✅
Address     ✅
Cart        ✅
CartItem    ✅
Order       ✅ (after fix)
OrderItem   ✅
Payment     ✅
Shipment    ✅
Coupon      ✅ (after fix)
CouponUsage ✅
```

---

## Complete Relation Diagram
```
┌─────────────────────────────────────────────────────────────────────┐
│                         AUTH & USERS                                │
└─────────────────────────────────────────────────────────────────────┘

                         ┌──────────────────────┐
                         │         User         │
                         ├──────────────────────┤
                         │ id (PK)              │
                         │ name                 │
                         │ email (unique)       │
                         │ phone?               │
                         │ role: Role           │
                         │ avatar?              │
                         │ isActive             │
                         │ isVerified           │
                         │ deletedAt?           │
                         └──────────────────────┘
                           │  │  │  │  │  │  │
          ┌────────────────┘  │  │  │  │  │  └─────────────────┐
          │         ┌─────────┘  │  │  │  └──────────┐         │
          │         │      ┌─────┘  │  └───────┐      │         │
          ▼         ▼      ▼        ▼          ▼      ▼         ▼
     ┌────────┐ ┌───────┐ ┌───────┐ ┌───────┐ ┌────┐ ┌──────┐ ┌──────────────┐
     │  Auth  │ │Session│ │Address│ │  Cart │ │Order│ │Coupon│ │InventoryLog  │
     │Provider│ │       │ │       │ │       │ │     │ │Usage │ │ OrderStatus  │
     │        │ │token  │ │label? │ │userId?│ │     │ │      │ │    Log       │
     │provider│ │device?│ │street │ │session│ │     │ │      │ │(performedBy) │
     │password│ │ip?    │ │city   │ │Id?    │ │     │ │      │ │(changedBy)   │
     │Hash?   │ │expires│ │state  │ │status │ │     │ │      │ └──────────────┘
     └────────┘ └───────┘ └───────┘ └───────┘ └─────┘ └──────┘


┌─────────────────────────────────────────────────────────────────────┐
│                         PRODUCT CATALOG                             │
└─────────────────────────────────────────────────────────────────────┘

     ┌──────────────────┐          ┌──────────────────┐
     │     Category     │          │      Brand       │
     ├──────────────────┤          ├──────────────────┤
     │ id (PK)          │          │ id (PK)          │
     │ name             │          │ name (unique)    │
     │ slug (unique)    │          │ slug (unique)    │
     │ parentId? (FK)───┼──self    │ logoUrl?         │
     │ image?           │          │ description?     │
     │ isActive         │          │ isActive         │
     │ displayOrder     │          └──────────────────┘
     └──────────────────┘                   │
              │                             │ 1
              │ 1                           │
              │                             │ many
              │ many                        │
              └──────────────┬──────────────┘
                             ▼
                    ┌─────────────────────────┐
                    │         Product         │
                    ├─────────────────────────┤
                    │ id (PK)                 │
                    │ name                    │
                    │ slug (unique)           │
                    │ description             │
                    │ shortDescription?       │
                    │ isActive                │
                    │ isFeatured              │
                    │ isNewArrival            │
                    │ metaTitle?              │
                    │ metaDescription?        │
                    │ brandId (FK)            │
                    │ categoryId (FK)         │
                    │ deletedAt?              │
                    └─────────────────────────┘
                        │         │        │
          ┌─────────────┘         │        └──────────────┐
          │ 1:many                │ 1:many         1:many  │
          ▼                       ▼                        ▼
┌──────────────────┐  ┌────────────────────┐  ┌────────────────────┐
│  ProductVariant  │  │   ProductImage     │  │  ProductAttribute  │
├──────────────────┤  ├────────────────────┤  ├────────────────────┤
│ id (PK)          │  │ id (PK)            │  │ id (PK)            │
│ productId (FK)   │  │ productId (FK)     │  │ productId (FK)     │
│ sku (unique)     │  │ variantId? (FK)────┼─►│ attributeName      │
│ size             │  │ imageUrl           │  │ attributeValue     │
│ color            │  │ altText?           │  │ displayOrder       │
│ colorHex?        │  │ isPrimary          │  └────────────────────┘
│ price            │  │ displayOrder       │
│ compareAtPrice?  │  └────────────────────┘
│ weight?          │
│ isActive         │
│ displayOrder     │
└──────────────────┘
         │
         │ 1:1
         ▼
┌──────────────────┐
│    Inventory     │
├──────────────────┤
│ id (PK)          │
│ variantId (FK)   │
│ quantity         │
│ reservedQuantity │
│ lowStockThreshold│
└──────────────────┘
         │
         │ 1:many
         ▼
┌──────────────────┐
│  InventoryLog    │
├──────────────────┤
│ id (PK)          │
│ inventoryId (FK) │
│ changeType       │
│ quantityBefore   │
│ quantityChange   │
│ quantityAfter    │
│ referenceId?     │
│ note?            │
│ performedBy (FK) │──────────────► User
└──────────────────┘


┌─────────────────────────────────────────────────────────────────────┐
│                         CART                                        │
└─────────────────────────────────────────────────────────────────────┘

          User
           │
           │ 1:many
           ▼
     ┌───────────┐
     │   Cart    │
     ├───────────┤
     │ id (PK)   │
     │ userId?   │
     │ sessionId?│
     │ status    │
     └───────────┘
           │
           │ 1:many
           ▼
     ┌───────────────┐
     │   CartItem    │
     ├───────────────┤
     │ id (PK)       │
     │ cartId (FK)   │
     │ variantId(FK) │──────────────► ProductVariant
     │ quantity      │
     │ savedForLater │
     └───────────────┘


┌─────────────────────────────────────────────────────────────────────┐
│                       ORDERS & PAYMENTS                             │
└─────────────────────────────────────────────────────────────────────┘

          User
           │
           │ 1:many
           ▼
     ┌─────────────────────────┐
     │          Order          │
     ├─────────────────────────┤
     │ id (PK)                 │
     │ userId (FK)             │
     │ status: OrderStatus     │
     │ shippingAddress: Json   │
     │ billingAddress: Json    │
     │ subtotal                │
     │ discountAmount          │
     │ taxAmount               │
     │ shippingAmount          │
     │ total                   │
     │ couponId? (FK)──────────┼──────────► Coupon
     │ couponCode?             │
     │ notes?                  │
     └─────────────────────────┘
       │        │       │      │
       │        │       │      │
    1:many    1:1     1:1   1:many
       │        │       │      │
       ▼        ▼       ▼      ▼
┌──────────┐ ┌───────┐ ┌────────┐ ┌───────────────┐
│OrderItem │ │Payment│ │Shipment│ │OrderStatusLog │
├──────────┤ ├───────┤ ├────────┤ ├───────────────┤
│orderId   │ │orderId│ │orderId │ │ orderId       │
│variantId─┼►│status │ │status  │ │ status        │
│snapshot: │ │method │ │carrier?│ │ note?         │
│-name     │ │gateway│ │tracking│ │ changedBy(FK)─┼──► User
│-sku      │ │amount │ │Number? │ └───────────────┘
│-size     │ │paidAt?│ │shipped?│
│-color    │ └───────┘ │deliver?│
│-imageUrl │           └────────┘
│unitPrice │
│quantity  │
│totalPrice│
└──────────┘


┌─────────────────────────────────────────────────────────────────────┐
│                       COUPONS & DISCOUNTS                           │
└─────────────────────────────────────────────────────────────────────┘

                    ┌──────────────────────────┐
                    │          Coupon          │
                    ├──────────────────────────┤
                    │ id (PK)                  │
                    │ code (unique)            │
                    │ discountType             │
                    │ discountValue            │
                    │ minOrderAmount?          │
                    │ maxDiscountAmount?       │
                    │ maxUses?                 │
                    │ usedCount                │
                    │ maxUsesPerUser           │
                    │ validFrom                │
                    │ validUntil?              │
                    │ isActive                 │
                    │ appliesTo                │
                    └──────────────────────────┘
                          │           │
                   1:many │           │ 1:many
                          │           │
                          ▼           ▼
          ┌───────────────────┐  ┌─────────────────┐
          │ CouponRestriction │  │  CouponUsage    │
          ├───────────────────┤  ├─────────────────┤
          │ id (PK)           │  │ id (PK)         │
          │ couponId (FK)     │  │ couponId (FK)   │
          │ entityType        │  │ userId (FK)─────┼──► User
          │ entityId          │  │ orderId (FK)────┼──► Order
          │                   │  │ discountAmount  │
          │ points to:        │  │ usedAt          │
          │ → Product.id  OR  │  └─────────────────┘
          │ → Category.id OR  │
          │ → Brand.id        │
          └───────────────────┘


┌─────────────────────────────────────────────────────────────────────┐
│                     ALL ENUMS                                       │
└─────────────────────────────────────────────────────────────────────┘

Role              AuthProviderType    CartStatus
─────             ────────────────    ──────────
CUSTOMER          EMAIL               ACTIVE
ADMIN             GOOGLE              MERGED
                                      ABANDONED
                                      CONVERTED

OrderStatus       PaymentStatus       PaymentMethod
───────────       ─────────────       ─────────────
PENDING           PENDING             CARD
CONFIRMED         SUCCESS             UPI
PROCESSING        FAILED              NET_BANKING
SHIPPED           REFUNDED            CASH_ON_DELIVERY
DELIVERED                             WALLET
CANCELLED
RETURNED          ShipmentStatus      ChangeType
REFUNDED          ──────────────      ──────────
                  PREPARING           RESTOCK
DiscountType      SHIPPED             SOLD
────────────      IN_TRANSIT          RETURNED
PERCENTAGE        OUT_FOR_DELIVERY    CANCELLED
FLAT              DELIVERED           MANUAL_ADJUSTMENT
FREE_SHIPPING     RETURNED            DAMAGED

CouponAppliesTo
───────────────
ALL
PRODUCT
CATEGORY
BRAND