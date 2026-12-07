import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  isAdmin: { type: Boolean, default: false },
}, { timestamps: true }));

export const Product = model('Product', new Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  description: String,
  image: String,
  category: { type: String, default: 'General' },
  stock: { type: Number, default: 0 },
}, { timestamps: true }));

export const Order = model('Order', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{ product: { type: Schema.Types.ObjectId, ref: 'Product' }, name: String, price: Number, qty: Number }],
  total: Number,
  address: String,
  paymentId: String,
  couponCode: String,
  discount: { type: Number, default: 0 },
  paymentStatus: { type: String, default: 'Paid' },
  status: { type: String, enum: ['Processing', 'Shipped', 'Delivered', 'Cancelled'], default: 'Processing' },
}, { timestamps: true }));

// One review per customer per product. Helpful votes are limited to one per user.
export const Review = model('Review', new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, trim: true, maxlength: 100, default: '' },
  comment: { type: String, trim: true, required: true, maxlength: 1500 },
  audioUrl: { type: String, default: '' },
  verifiedPurchase: { type: Boolean, default: false },
  helpfulBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true }));
Review.schema.index({ product: 1, user: 1 }, { unique: true });


export const Coupon = model('Coupon', new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  type: { type: String, enum: ['percent', 'fixed'], default: 'percent' },
  value: { type: Number, required: true, min: 1 },
  minOrder: { type: Number, default: 0 },
  maxDiscount: { type: Number, default: 0 },
  expiresAt: Date,
  usageLimit: { type: Number, default: 0 },
  usedCount: { type: Number, default: 0 },
  active: { type: Boolean, default: true }
}, { timestamps: true }));

export const Wishlist = model('Wishlist', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  products: [{ type: Schema.Types.ObjectId, ref: 'Product' }]
}, { timestamps: true }));

export const PendingPayment = model('PendingPayment', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  razorpayOrderId: { type: String, required: true, unique: true },
  lines: [{ product: Schema.Types.ObjectId, name: String, price: Number, qty: Number }],
  address: String, couponCode: String, total: Number,
  state: { type: String, enum: ['pending','completed'], default: 'pending' },
  finalOrder: { type: Schema.Types.ObjectId, ref: 'Order' }
}, { timestamps: true }));


// ShopKart 4.0 add-on models
export const ProductQuestion = model('ProductQuestion', new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  question: { type: String, required: true, maxlength: 500 },
  answer: { type: String, default: '', maxlength: 1500 },
  answeredBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true }));

export const Notification = model('Notification', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: String, message: String, read: { type: Boolean, default: false },
  link: { type: String, default: '/orders' }
}, { timestamps: true }));

export const ReturnRequest = model('ReturnRequest', new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, maxlength: 800 },
  status: { type: String, enum: ['Requested','Approved','Rejected','Refunded'], default: 'Requested' },
  adminNote: String
}, { timestamps: true }));

export const Loyalty = model('Loyalty', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  points: { type: Number, default: 0 },
  lifetimePoints: { type: Number, default: 0 }
}, { timestamps: true }));

export const FlashSale = model('FlashSale', new Schema({
  title: { type: String, required: true },
  product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  salePrice: { type: Number, required: true, min: 0 },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  active: { type: Boolean, default: true }
}, { timestamps: true }));

export const ViewedProducts = model('ViewedProducts', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  products: [{ type: Schema.Types.ObjectId, ref: 'Product' }]
}, { timestamps: true }));
