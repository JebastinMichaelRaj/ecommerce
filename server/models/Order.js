const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  { fullName: String, phone: String, line1: String, line2: String, city: String, state: String, postalCode: String, country: { type: String, default: 'India' } },
  { _id: false }
);

const ORDER_STATUSES = ['Processing', 'Shipped', 'Delivered', 'Cancelled'];

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        name: String,
        image: String,
        sku: String,
        price: { type: Number, required: true }, // price at time of purchase
        quantity: { type: Number, required: true, min: 1 },
        _id: false,
      },
    ],
    itemsTotal: Number,
    discount: { type: Number, default: 0 },
    shippingFee: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    coupon: { code: String, discount: Number, _id: false },

    status: { type: String, enum: ORDER_STATUSES, default: 'Processing', index: true },
    statusHistory: [{ status: String, note: String, at: { type: Date, default: Date.now }, _id: false }],

    shippingAddress: addressSchema,
    billingAddress: addressSchema,

    paymentMethod: { type: String, default: 'razorpay' },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded', 'refund_pending'], default: 'pending', index: true },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: String,
    refundId: String,
    paidAt: Date,
    stockDeducted: { type: Boolean, default: false },

    orderedDate: { type: Date, default: Date.now },
    deliveryDate: Date, // estimated until delivered, then actual
    trackingNumber: String,

    returnRequest: {
      status: { type: String, enum: ['Requested', 'Approved', 'Rejected', 'Completed'] },
      reason: String,
      adminNote: String,
      requestedAt: Date,
      _id: false,
    },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
