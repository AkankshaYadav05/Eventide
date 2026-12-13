import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const publicUser = (user) => ({ id: user.id, full_name: user.full_name, email: user.email, role: user.role });
const tokenFor = (user) => jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '2h' });
router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const { name, full_name, email, password } = req.body;
  const role = req.body.role || 'user';
  if (!['user', 'organizer'].includes(role)) {
    return res.status(400).json({ message: 'Registration role must be user or organizer' });
  }
  const displayName = String(full_name || name || '').trim();
  if (!displayName || !/^\S+@\S+\.\S+$/.test(String(email || '')) || String(password || '').length < 8) return res.status(400).json({ message: 'Name, valid email and password of at least 8 characters are required' });
  const normalizedEmail = String(email).toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ message: 'Email is already registered' });
  const user = await User.create({ full_name: displayName, email: normalizedEmail, password: await bcrypt.hash(password, 12), role });
  return res.status(201).json({ user: publicUser(user), token: tokenFor(user) });
}));
router.post('/login', authLimiter, asyncHandler(async (req, res) => {
  const requestedRole = req.body.role || 'user';
  if (!['user', 'organizer'].includes(requestedRole)) return res.status(400).json({ message: 'Role must be user or organizer' });
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase().trim() }).select('+password');
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.password))) return res.status(401).json({ message: 'Invalid email or password' });
  if (user.role !== requestedRole) {
    const message = requestedRole === 'organizer'
      ? 'This account does not have event organizer access'
      : 'Use the attendee sign-in page for this account';
    return res.status(403).json({ message });
  }
  return res.json({ user: publicUser(user), token: tokenFor(user) });
}));
router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;
