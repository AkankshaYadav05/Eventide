import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
if (!process.env.MONGODB_URI || !process.env.ADMIN_EMAIL) throw new Error('Set MONGODB_URI and ADMIN_EMAIL');
await mongoose.connect(process.env.MONGODB_URI);
const user = await User.findOneAndUpdate({ email: process.env.ADMIN_EMAIL.toLowerCase() }, { role: 'admin' }, { new: true });
if (!user) { await mongoose.disconnect(); throw new Error('No registered user found for ADMIN_EMAIL'); }
console.log(`Promoted ${user.email} to admin`);
await mongoose.disconnect();
