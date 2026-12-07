import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Product, Order, Review, Coupon, Wishlist, PendingPayment, ProductQuestion, Notification, ReturnRequest, Loyalty, FlashSale, ViewedProducts } from './models.js';
import { protect, admin } from './middleware.js';

const r = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const audioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-wav'];
    cb(allowed.includes(file.mimetype) ? null : new Error('Use a supported audio format (WebM, OGG, MP4, MP3 or WAV)'), allowed.includes(file.mimetype));
  },
});
const sign = (u) => ({
  token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' }),
  user: { _id: u._id, name: u.name, email: u.email, isAdmin: u.isAdmin },
});
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(400).json({ message: e.message }));

// ---------- Auth ----------
r.post('/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ message: 'Name, email and a password of 6+ characters are required' });
  if (await User.findOne({ email })) return res.status(400).json({ message: 'Email already registered' });
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json(sign(user));
}));

r.post('/auth/login', wrap(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password)))
    return res.status(401).json({ message: 'Invalid email or password' });
  res.json(sign(user));
}));

// ---------- Products (pagination + search + category) ----------
r.get('/products', wrap(async (req, res) => {
  const { search = '', category = '', page = 1, limit = 8, sort = 'newest' } = req.query;
  const q = {};
  if (search) q.name = { $regex: search, $options: 'i' };
  if (category) q.category = category;
  const total = await Product.countDocuments(q);
  const orderBy = { newest: '-createdAt', priceLow: 'price', priceHigh: '-price', name: 'name' };
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 8));
  const safePage = Math.max(1, Number(page) || 1);
  const products = await Product.find(q).sort(orderBy[sort] || '-createdAt').skip((safePage - 1) * safeLimit).limit(safeLimit);
  res.json({ products, page: safePage, pages: Math.ceil(total / safeLimit) || 1 });
}));
r.get('/products/categories', wrap(async (req, res) => res.json(await Product.distinct('category'))));
r.get('/products/:id', wrap(async (req, res) => {
  const p = await Product.findById(req.params.id);
  p ? res.json(p) : res.status(404).json({ message: 'Product not found' });
}));
r.post('/products', protect, admin, wrap(async (req, res) => res.status(201).json(await Product.create(req.body))));
r.put('/products/:id', protect, admin, wrap(async (req, res) =>
  res.json(await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }))));
r.delete('/products/:id', protect, admin, wrap(async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
}));


// ---------- Product ratings & reviews ----------
// Public summary and paginated review list.
r.get('/products/:id/reviews', wrap(async (req, res) => {
  const { id } = req.params;
  if (!(await Product.exists({ _id: id }))) return res.status(404).json({ message: 'Product not found' });
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit || '10', 10)));
  const [summaryRows, total, reviews] = await Promise.all([
    Review.aggregate([
      { $match: { product: (await Product.findById(id))._id } },
      { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 },
        five: { $sum: { $cond: [{ $eq: ['$rating', 5] }, 1, 0] } },
        four: { $sum: { $cond: [{ $eq: ['$rating', 4] }, 1, 0] } },
        three: { $sum: { $cond: [{ $eq: ['$rating', 3] }, 1, 0] } },
        two: { $sum: { $cond: [{ $eq: ['$rating', 2] }, 1, 0] } },
        one: { $sum: { $cond: [{ $eq: ['$rating', 1] }, 1, 0] } } } }
    ]),
    Review.countDocuments({ product: id }),
    Review.find({ product: id }).populate('user', 'name').sort('-createdAt')
      .skip((page - 1) * limit).limit(limit)
  ]);
  const summary = summaryRows[0] || { average: 0, count: 0, five: 0, four: 0, three: 0, two: 0, one: 0 };
  const mine = req.headers.authorization?.startsWith('Bearer ')
    ? await (async () => {
        try {
          const { id: userId } = jwt.verify(req.headers.authorization.slice(7), process.env.JWT_SECRET);
          return await Review.findOne({ product: id, user: userId }).select('_id rating title comment');
        } catch { return null; }
      })()
    : null;
  res.json({ summary: { average: Number(summary.average.toFixed(1)), count: summary.count,
    distribution: { 5: summary.five, 4: summary.four, 3: summary.three, 2: summary.two, 1: summary.one } },
    reviews, page, pages: Math.max(1, Math.ceil(total / limit)), mine });
}));

r.post('/products/:id/reviews', protect, audioUpload.single('voice'), wrap(async (req, res) => {
  const { rating, title = '', comment = '' } = req.body;
  const score = Number(rating);
  if (!Number.isInteger(score) || score < 1 || score > 5)
    return res.status(400).json({ message: 'Choose a rating from 1 to 5 stars' });
  if (!comment.trim()) return res.status(400).json({ message: 'Please write a review' });
  if (comment.trim().length > 1500 || title.trim().length > 100)
    return res.status(400).json({ message: 'Review is too long' });
  if (!(await Product.exists({ _id: req.params.id })))
    return res.status(404).json({ message: 'Product not found' });
  const purchased = await Order.exists({
    user: req.user._id, status: 'Delivered',
    items: { $elemMatch: { product: req.params.id } }
  });
  try {
    const review = await Review.create({ product: req.params.id, user: req.user._id,
      rating: score, title: title.trim(), comment: comment.trim(), audioUrl: req.file ? `/uploads/${req.file.filename}` : '', verifiedPurchase: Boolean(purchased) });
    res.status(201).json(await review.populate('user', 'name'));
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: 'You have already reviewed this product. Edit your existing review instead.' });
    throw e;
  }
}));

r.put('/reviews/:id', protect, audioUpload.single('voice'), wrap(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, user: req.user._id });
  if (!review) return res.status(404).json({ message: 'Review not found or you do not own it' });
  const score = Number(req.body.rating);
  const title = String(req.body.title || '').trim();
  const comment = String(req.body.comment || '').trim();
  if (!Number.isInteger(score) || score < 1 || score > 5) return res.status(400).json({ message: 'Choose a rating from 1 to 5 stars' });
  if (!comment || comment.length > 1500 || title.length > 100) return res.status(400).json({ message: 'Enter a review (maximum 1500 characters)' });
  review.rating = score; review.title = title; review.comment = comment;
  if (req.file) review.audioUrl = `/uploads/${req.file.filename}`;
  await review.save();
  res.json(await review.populate('user', 'name'));
}));

r.delete('/reviews/:id', protect, wrap(async (req, res) => {
  const review = await Review.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!review) return res.status(404).json({ message: 'Review not found or you do not own it' });
  res.json({ message: 'Review deleted' });
}));

r.post('/reviews/:id/helpful', protect, wrap(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) return res.status(404).json({ message: 'Review not found' });
  if (String(review.user) === String(req.user._id)) return res.status(400).json({ message: 'You cannot vote on your own review' });
  const alreadyVoted = review.helpfulBy.some((id) => String(id) === String(req.user._id));
  if (alreadyVoted) review.helpfulBy.pull(req.user._id);
  else review.helpfulBy.push(req.user._id);
  await review.save();
  res.json({ helpful: review.helpfulBy.length, voted: !alreadyVoted });
}));

// ---------- Orders ----------
// Prices are re-read from the DB so the client cannot tamper with them.
// Payment is simulated (test mode). To use Razorpay/Stripe, verify the payment here before creating the order.
r.post('/orders', protect, wrap(async (req, res) => {
  const { items, address, couponCode } = req.body;
  if (!items?.length || !address) return res.status(400).json({ message: 'Cart and address are required' });
  const lines = [];
  let total = 0;
  for (const it of items) {
    const p = await Product.findById(it.product);
    if (!p) throw new Error('Product not found');
    if (!Number.isInteger(Number(it.qty)) || Number(it.qty) < 1 || p.stock < Number(it.qty)) throw new Error(`Invalid quantity or only ${p.stock} left of ${p.name}`);
    const sale=await FlashSale.findOne({product:p._id,active:true,startsAt:{$lte:new Date()},endsAt:{$gt:new Date()}});
    const unitPrice=sale?sale.salePrice:p.price;
    lines.push({ product: p._id, name: p.name, price: unitPrice, qty: it.qty });
    total += unitPrice * it.qty;
  }
  const couponResult = await getDiscount(couponCode, total);
  const discount = couponResult.discount; total = Math.round((total - discount) * 100) / 100;
  for (const l of lines) {
    const updated = await Product.findOneAndUpdate({ _id: l.product, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty } });
    if (!updated) return res.status(409).json({ message: 'Stock changed, please retry' });
  }
  if (couponResult.coupon) await Coupon.updateOne({ _id: couponResult.coupon._id }, { $inc: { usedCount: 1 } });
  const order = await Order.create({
    user: req.user._id, items: lines, total, address, couponCode: couponResult.coupon?.code, discount, paymentId: 'DEMO_' + Date.now(), paymentStatus: 'Demo',
  });
  await Loyalty.findOneAndUpdate({user:req.user._id},{$inc:{points:Math.floor(total/100),lifetimePoints:Math.floor(total/100)}},{upsert:true,new:true});
  await Notification.create({user:req.user._id,title:'Order placed',message:`Your order #${String(order._id).slice(-6)} has been placed.`,link:'/orders'});
  res.status(201).json(order);
}));
r.get('/orders/mine', protect, wrap(async (req, res) => res.json(await Order.find({ user: req.user._id }).sort('-createdAt'))));

// Cancel an order (customer can cancel only their own Processing order)
r.put('/orders/:id/cancel', protect, wrap(async (req, res) => {

  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      user: req.user._id,
      status: 'Processing'
    },
    {
      $set: { status: 'Cancelled' }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!order) {
    const existing = await Order.findOne({
      _id: req.params.id,
      user: req.user._id
    });

    if (!existing) {
      return res.status(404).json({ message: 'Order not found' });
    }

    return res.status(400).json({
      message: 'This order can no longer be cancelled'
    });
  }

  // Restore product stock
  for (const item of order.items) {
    if (item.product) {
      await Product.updateOne(
        { _id: item.product },
        { $inc: { stock: item.qty } }
      );
    }
  }

  // Notify customer
  await Notification.create({
    user: req.user._id,
    title: 'Order cancelled',
    message: `Your order #${String(order._id).slice(-6)} has been cancelled.`,
    link: '/orders'
  });

  res.json(order);
}));

r.get('/orders', protect, admin, wrap(async (req, res) =>
  res.json(await Order.find().populate('user', 'name email').sort('-createdAt'))));
r.put('/orders/:id/status', protect, admin, wrap(async (req, res) => {
  const order=await Order.findByIdAndUpdate(req.params.id,{status:req.body.status},{new:true,runValidators:true});
  if(!order) return res.status(404).json({message:'Order not found'});
  await Notification.create({user:order.user,title:'Order update',message:`Your order #${String(order._id).slice(-6)} is now ${order.status}.`,link:'/orders'});
  res.json(order);
}));

// ---------- Users (admin) ----------
r.get('/users', protect, admin, wrap(async (req, res) => res.json(await User.find().select('-password').sort('-createdAt'))));


// ---- Profile ----
r.get('/profile', protect, wrap(async (req, res) => res.json(await User.findById(req.user._id).select('name email isAdmin createdAt'))));
r.put('/profile', protect, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Enter a valid name' });
  const u = await User.findByIdAndUpdate(req.user._id, { name }, { new: true }).select('name email isAdmin');
  res.json(u);
}));

// ---- Wishlist ----
r.get('/wishlist', protect, wrap(async (req, res) => {
  const list = await Wishlist.findOne({ user: req.user._id }).populate('products');
  res.json(list?.products || []);
}));
r.post('/wishlist/:id', protect, wrap(async (req, res) => {
  if (!(await Product.exists({ _id: req.params.id }))) return res.status(404).json({ message: 'Product not found' });
  const list = await Wishlist.findOneAndUpdate({ user: req.user._id }, { $addToSet: { products: req.params.id } }, { upsert: true, new: true }).populate('products');
  res.json(list.products);
}));
r.delete('/wishlist/:id', protect, wrap(async (req, res) => {
  const list = await Wishlist.findOneAndUpdate({ user: req.user._id }, { $pull: { products: req.params.id } }, { new: true }).populate('products');
  res.json(list?.products || []);
}));

// ---- Coupons ----
async function getDiscount(code, subtotal) {
  if (!code) return { coupon: null, discount: 0 };
  const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase(), active: true });
  if (!coupon || (coupon.expiresAt && coupon.expiresAt < new Date()) ||
      (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) || subtotal < coupon.minOrder)
    throw new Error('Coupon invalid, expired, or minimum cart value not met');
  const discount = Math.round(Math.min(subtotal, coupon.maxDiscount > 0 ? coupon.maxDiscount : Infinity,
    coupon.type === 'percent' ? subtotal * coupon.value / 100 : coupon.value) * 100) / 100;
  return { coupon, discount };
}
r.post('/coupons/validate', protect, wrap(async (req, res) => {
  const subtotal = Math.max(0, Number(req.body.subtotal) || 0);
  const { coupon, discount } = await getDiscount(req.body.code, subtotal);
  if (!coupon) return res.status(400).json({ message: 'Enter a coupon code' });
  res.json({ code: coupon.code, discount, total: Math.round((subtotal - discount) * 100) / 100 });
}));
r.get('/coupons', protect, admin, wrap(async (_req, res) => res.json(await Coupon.find().sort('-createdAt'))));
r.post('/coupons', protect, admin, wrap(async (req, res) => {
  const { code, type = 'percent', value, minOrder = 0, maxDiscount = 0, expiresAt, usageLimit = 0 } = req.body;
  if (!code || !['percent','fixed'].includes(type) || !(Number(value) > 0) || (type === 'percent' && Number(value) > 100))
    return res.status(400).json({ message: 'Enter a valid code and discount value' });
  res.status(201).json(await Coupon.create({ code: String(code).toUpperCase(), type, value, minOrder, maxDiscount, expiresAt: expiresAt || undefined, usageLimit }));
}));
r.delete('/coupons/:id', protect, admin, wrap(async (req, res) => { await Coupon.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); }));

// ---- Admin analytics ----
r.get('/admin/analytics', protect, admin, wrap(async (_req, res) => {
  const orders = await Order.find({ status: { $ne: 'Cancelled' } }).select('total createdAt paymentStatus');
  const revenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
  const daily = {};
  for (const o of orders) { const day = o.createdAt.toISOString().slice(0,10); daily[day] = (daily[day] || 0) + o.total; }
  const lowStock = await Product.find({ stock: { $lte: 5 } }).select('name stock').limit(20);
  res.json({ revenue, orderCount: orders.length, averageOrder: orders.length ? Math.round(revenue / orders.length) : 0,
    daily: Object.entries(daily).sort(([a],[b]) => a.localeCompare(b)).slice(-14).map(([day, amount]) => ({ day, amount })), lowStock });
}));

// ---- Razorpay (requires test keys; server verifies signature and actual paid amount) ----
async function razorpayFetch(endpoint, options = {}) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1/${endpoint}`, {
    ...options, headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.description || 'Razorpay request failed');
  return data;
}
r.post('/payments/razorpay/order', protect, wrap(async (req, res) => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
    return res.status(503).json({ message: 'Configure Razorpay TEST keys in server/.env' });
  const { items, address, couponCode } = req.body;
  if (!Array.isArray(items) || !items.length || !String(address || '').trim()) return res.status(400).json({ message: 'Cart and address required' });
  let subtotal = 0; const lines = [];
  for (const item of items) {
    const p = await Product.findById(item.product); const qty = Number(item.qty);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > p.stock) return res.status(400).json({ message: 'Invalid item or insufficient stock' });
    const sale=await FlashSale.findOne({product:p._id,active:true,startsAt:{$lte:new Date()},endsAt:{$gt:new Date()}});
    const unitPrice=sale?sale.salePrice:p.price;
    lines.push({ product: p._id, name: p.name, price: unitPrice, qty }); subtotal += unitPrice * qty;
  }
  const { coupon, discount } = await getDiscount(couponCode, subtotal);
  const total = Math.round((subtotal - discount) * 100) / 100;
  if (total < 1) return res.status(400).json({ message: 'Razorpay requires a payable amount of at least ₹1' });
  const order = await razorpayFetch('orders', { method: 'POST', body: JSON.stringify({ amount: Math.round(total * 100), currency: 'INR', receipt: `sk_${Date.now()}` }) });
  await PendingPayment.create({ user: req.user._id, razorpayOrderId: order.id, lines, address: String(address).trim(), couponCode: coupon?.code, total });
  res.json({ razorpayOrderId: order.id, key: process.env.RAZORPAY_KEY_ID, amount: order.amount, currency: order.currency });
}));
r.post('/payments/razorpay/verify', protect, wrap(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const pending = await PendingPayment.findOne({ razorpayOrderId: razorpay_order_id, user: req.user._id });
  if (!pending) return res.status(404).json({ message: 'Payment order not found' });
  if (pending.state === 'completed') return res.json(await Order.findById(pending.finalOrder));
  const expected = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '').update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(razorpay_signature || ''));
  if (!process.env.RAZORPAY_KEY_SECRET || a.length !== b.length || !timingSafeEqual(a, b)) return res.status(400).json({ message: 'Invalid payment signature' });
  const payment = await razorpayFetch(`payments/${encodeURIComponent(razorpay_payment_id)}`);
  if (payment.order_id !== razorpay_order_id || payment.status !== 'captured' || payment.amount !== Math.round(pending.total * 100))
    return res.status(400).json({ message: 'Payment is not captured or amount mismatch' });
  for (const l of pending.lines) {
    const p = await Product.findOneAndUpdate({ _id: l.product, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty } });
    if (!p) return res.status(409).json({ message: 'Payment captured but stock changed. Contact shop admin with payment ID: ' + razorpay_payment_id });
  }
  const subtotal = pending.lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const order = await Order.create({ user: req.user._id, items: pending.lines, address: pending.address, total: pending.total,
    discount: Math.round((subtotal - pending.total) * 100) / 100, couponCode: pending.couponCode,
    paymentId: razorpay_payment_id, paymentStatus: 'Paid' });
  pending.state = 'completed'; pending.finalOrder = order._id; await pending.save();
  const earned=Math.floor(pending.total/100); await Loyalty.findOneAndUpdate({user:req.user._id},{$inc:{points:earned,lifetimePoints:earned}},{upsert:true,new:true});
  await Notification.create({user:req.user._id,title:'Order placed',message:`Your order #${String(order._id).slice(-6)} has been placed.`,link:'/orders'});
  if (pending.couponCode) await Coupon.updateOne({ code: pending.couponCode }, { $inc: { usedCount: 1 } });
  res.status(201).json(order);
}));

// ---- Gemini AI chatbot (server-only API key) ----
r.post('/chat', wrap(async (req, res) => {
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ message: 'Set GEMINI_API_KEY in server/.env to enable AI chatbot' });
  const message = String(req.body.message || '').trim().slice(0, 700);
  if (!message) return res.status(400).json({ message: 'Please enter a question' });
  const products = await Product.find().select('name price category description stock').limit(35).lean();
  const prompt = `You are ShopKart's shopping assistant. Use only this catalogue for product recommendations. Never invent prices, availability, policies or products. Be helpful and brief. Catalogue: ${JSON.stringify(products)}. User question: ${message}`;
  const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
  });
  const data = await response.json();
  if (!response.ok) return res.status(502).json({ message: data.error?.message || 'AI assistant unavailable' });
  res.json({ reply: data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || 'Sorry, I cannot answer right now.' });
}));


// ================= ShopKart 4.0 features =================

// Recently viewed products and catalogue-based recommendations.
r.post('/products/:id/view', protect, wrap(async (req,res) => {
  if (!(await Product.exists({_id:req.params.id}))) return res.status(404).json({message:'Product not found'});
  await ViewedProducts.findOneAndUpdate({user:req.user._id}, {$pull:{products:req.params.id}}, {upsert:true});
  await ViewedProducts.findOneAndUpdate({user:req.user._id}, {$push:{products:{$each:[req.params.id],$position:0,$slice:12}}}, {upsert:true});
  res.json({ok:true});
}));
r.get('/products/recently-viewed', protect, wrap(async (req,res) => {
  const v=await ViewedProducts.findOne({user:req.user._id}).populate('products');
  res.json(v?.products || []);
}));
r.get('/products/recommended', protect, wrap(async (req,res) => {
  const viewed=await ViewedProducts.findOne({user:req.user._id}).populate('products');
  const cats=[...new Set((viewed?.products||[]).map(p=>p.category))];
  const bought=await Order.find({user:req.user._id}).select('items.product');
  const exclude=[...(viewed?.products||[]).map(p=>p._id), ...bought.flatMap(o=>o.items.map(i=>i.product))];
  const q=cats.length ? {category:{$in:cats},_id:{$nin:exclude},stock:{$gt:0}} : {stock:{$gt:0},_id:{$nin:exclude}};
  res.json(await Product.find(q).limit(8));
}));

// Pincode checker is a clearly labelled demo estimate, not a live courier lookup.
r.post('/delivery/check', wrap(async (req,res) => {
  const pin=String(req.body.pincode||'').trim();
  if(!/^[1-9][0-9]{5}$/.test(pin)) return res.status(400).json({message:'Enter a valid 6-digit Indian PIN code'});
  const days=4+(Number(pin.slice(-1))%3);
  res.json({available:true,pincode:pin,estimatedDays:`${days}-${days+2} days`,message:'Demo estimate only. Confirm with courier before dispatch.'});
}));

// Customer product questions; admins can answer.
r.get('/admin/questions', protect, admin, wrap(async(req,res)=>res.json(await ProductQuestion.find().populate('product','name').populate('user','name email').sort('-createdAt'))));
r.get('/products/:id/questions', wrap(async(req,res)=>{
  res.json(await ProductQuestion.find({product:req.params.id}).populate('user','name').sort('-createdAt'));
}));
r.post('/products/:id/questions', protect, wrap(async(req,res)=>{
  const question=String(req.body.question||'').trim();
  if(!question || question.length>500) return res.status(400).json({message:'Question must be 1-500 characters'});
  const row=await ProductQuestion.create({product:req.params.id,user:req.user._id,question});
  res.status(201).json(await row.populate('user','name'));
}));
r.put('/questions/:id/answer', protect, admin, wrap(async(req,res)=>{
  const answer=String(req.body.answer||'').trim();
  if(!answer || answer.length>1500) return res.status(400).json({message:'Answer must be 1-1500 characters'});
  const row=await ProductQuestion.findByIdAndUpdate(req.params.id,{answer,answeredBy:req.user._id},{new:true}).populate('user','name');
  if(!row) return res.status(404).json({message:'Question not found'});
  await Notification.create({user:row.user,title:'Your product question was answered',message:'An admin has answered your product question.',link:'/features'});
  res.json(row);
}));

// Loyalty points: 1 point for every ₹100 on successful paid/demo orders.
r.get('/loyalty', protect, wrap(async(req,res)=>{
  const l=await Loyalty.findOne({user:req.user._id}) || {points:0,lifetimePoints:0};
  res.json(l);
}));
r.post('/loyalty/redeem', protect, wrap(async(req,res)=>{
  const points=Math.floor(Number(req.body.points));
  if(!Number.isInteger(points)||points<100) return res.status(400).json({message:'Redeem at least 100 points'});
  const l=await Loyalty.findOne({user:req.user._id});
  if(!l || l.points<points) return res.status(400).json({message:'Not enough reward points'});
  l.points-=points; await l.save();
  res.json({points:l.points,redeemed:points,discount:points});
}));

// Notifications centre.
r.get('/notifications', protect, wrap(async(req,res)=>res.json(await Notification.find({user:req.user._id}).sort('-createdAt').limit(50))));
r.put('/notifications/:id/read', protect, wrap(async(req,res)=>{
  const n=await Notification.findOneAndUpdate({_id:req.params.id,user:req.user._id},{read:true},{new:true});
  if(!n) return res.status(404).json({message:'Notification not found'});
  res.json(n);
}));

// Return/refund requests; customer can request only for their delivered order.
r.get('/returns/mine', protect, wrap(async(req,res)=>res.json(await ReturnRequest.find({user:req.user._id}).populate('order','total status createdAt').sort('-createdAt'))));
r.post('/returns', protect, wrap(async(req,res)=>{
  const {orderId,reason}=req.body;
  const order=await Order.findOne({_id:orderId,user:req.user._id});
  if(!order) return res.status(404).json({message:'Order not found'});
  if(!['Delivered','Shipped'].includes(order.status)) return res.status(400).json({message:'Return requests are available for shipped or delivered orders'});
  if(!String(reason||'').trim()) return res.status(400).json({message:'Please enter a return reason'});
  if(await ReturnRequest.exists({order:orderId,user:req.user._id,status:{$in:['Requested','Approved','Refunded']}})) return res.status(409).json({message:'A return request already exists'});
  const rr=await ReturnRequest.create({order:orderId,user:req.user._id,reason:String(reason).trim()});
  res.status(201).json(rr);
}));
r.get('/returns', protect, admin, wrap(async(req,res)=>res.json(await ReturnRequest.find().populate('user','name email').populate('order','total status').sort('-createdAt'))));
r.put('/returns/:id/status', protect, admin, wrap(async(req,res)=>{
  const status=req.body.status;
  if(!['Approved','Rejected','Refunded'].includes(status)) return res.status(400).json({message:'Invalid return status'});
  const rr=await ReturnRequest.findByIdAndUpdate(req.params.id,{status,adminNote:String(req.body.adminNote||'')},{new:true});
  if(!rr) return res.status(404).json({message:'Return request not found'});
  if(status==='Approved'||status==='Rejected'||status==='Refunded') await Notification.create({user:rr.user,title:'Return request update',message:`Your return request status is now ${status}.`,link:'/orders'});
  res.json(rr);
}));

// Flash sales, managed by admins and displayed only while active and within schedule.
r.get('/flash-sales', wrap(async(req,res)=>{
  const now=new Date();
  res.json(await FlashSale.find({active:true,startsAt:{$lte:now},endsAt:{$gt:now}}).populate('product').sort('endsAt'));
}));
r.get('/admin/flash-sales', protect, admin, wrap(async(req,res)=>res.json(await FlashSale.find().populate('product').sort('-createdAt'))));
r.post('/admin/flash-sales', protect, admin, wrap(async(req,res)=>{
  const {title,product,salePrice,startsAt,endsAt}=req.body;
  if(!title||!product||!(Number(salePrice)>=0)||!startsAt||!endsAt||new Date(endsAt)<=new Date(startsAt)) return res.status(400).json({message:'Enter valid sale details and dates'});
  const p=await Product.findById(product);
  if(!p||Number(salePrice)>=p.price) return res.status(400).json({message:'Sale price must be lower than product price'});
  res.status(201).json(await FlashSale.create({title,product,salePrice,startsAt,endsAt}));
}));
r.delete('/admin/flash-sales/:id', protect, admin, wrap(async(req,res)=>{await FlashSale.findByIdAndDelete(req.params.id);res.json({message:'Deleted'});}));


export default r;
