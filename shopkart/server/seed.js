import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Product, Order } from './models.js';

const img = (s) => `https://picsum.photos/seed/${s}/400/300`;
const products = [
  ['Wireless Headphones', 2499, 'Electronics', 'Bluetooth over-ear headphones with 30h battery.'],
  ['Smart Watch', 3999, 'Electronics', 'Fitness tracking, heart rate and notifications.'],
  ['Laptop Backpack', 1299, 'Fashion', 'Water-resistant backpack with laptop sleeve.'],
  ['Running Shoes', 2999, 'Fashion', 'Lightweight shoes with cushioned sole.'],
  ['Coffee Mug Set', 599, 'Home', 'Set of 4 ceramic mugs.'],
  ['Desk Lamp', 899, 'Home', 'LED desk lamp with adjustable brightness.'],
  ['Mechanical Keyboard', 3299, 'Electronics', 'RGB keyboard with blue switches.'],
  ['Yoga Mat', 749, 'Sports', 'Non-slip 6mm yoga mat.'],
  ['Water Bottle', 399, 'Sports', 'Insulated 1L steel bottle.'],
  ['Sunglasses', 1199, 'Fashion', 'UV400 polarized sunglasses.'],
].map(([name, price, category, description], i) => ({ name, price, category, description, image: img('p' + i), stock: 25 }));

await mongoose.connect(process.env.MONGO_URI);
await Promise.all([User.deleteMany(), Product.deleteMany(), Order.deleteMany()]);
await User.create({ name: 'Admin', email: 'admin@shop.com', password: await bcrypt.hash('admin123', 10), isAdmin: true });
await Product.insertMany(products);
console.log('Seeded. Admin login: admin@shop.com / admin123');
process.exit(0);
