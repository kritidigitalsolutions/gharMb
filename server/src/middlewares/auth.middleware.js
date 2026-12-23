/**
 * Authentication Middleware
 * Handles MERN JWT token verification and populates req.user.
 */

const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

// Lazily load models to avoid circular dependencies during initialization
const getUserModel = () => mongoose.model('User');
const getAdminModel = () => mongoose.model('Admin');

// Short-lived in-memory user/admin lookup cache to avoid redundant DB round-trips per request
const AUTH_CACHE_TTL_MS = 30 * 1000;
const AUTH_CACHE_MAX_SIZE = 500;
const authUserCache = new Map();

const getCachedAuthUser = (id) => {
  const key = String(id);
  const entry = authUserCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    authUserCache.delete(key);
    return null;
  }
  return entry.user;
};

const setCachedAuthUser = (id, user) => {
  if (!id || !user) return;
  if (authUserCache.size >= AUTH_CACHE_MAX_SIZE) {
    const oldestKey = authUserCache.keys().next().value;
    if (oldestKey !== undefined) authUserCache.delete(oldestKey);
  }
  authUserCache.set(String(id), {
    user,
    expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
  });
};

const protect = async (req, res, next) => {
  try {
    let token;

    // 1. Extract Bearer Token from HTTP Authorization Header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        status: 'fail',
        message: 'You are not logged in. Please provide a valid token.',
      });
    }

    // 2. Verify Token
    try {
      const secret = process.env.JWT_SECRET || 'gharmb_secret_key_2026';
      const decoded = jwt.verify(token, secret);

      let user = getCachedAuthUser(decoded.id);

      if (!user) {
        const roleStr = (decoded.role || '').toLowerCase();

        if (roleStr === 'admin' || roleStr === 'superadmin' || roleStr === 'super_admin') {
          const Admin = getAdminModel();
          user = await Admin.findById(decoded.id).lean();
        } else {
          const User = getUserModel();
          user = await User.findById(decoded.id).lean();
        }

        // Fallback: If not found in primary collection, check Admin model
        if (!user) {
          const Admin = getAdminModel();
          user = await Admin.findById(decoded.id).lean();
        }

        // Fallback 2: Check User model
        if (!user) {
          const User = getUserModel();
          user = await User.findById(decoded.id).lean();
        }

        if (user && user.status !== 'Blocked' && user.isActive !== false) {
          setCachedAuthUser(decoded.id, user);
        }
      }

      if (!user) {
        return res.status(401).json({
          status: 'fail',
          message: 'The user belonging to this token no longer exists.',
        });
      }

      if (user.status === 'Blocked' || user.isActive === false) {
        authUserCache.delete(String(decoded.id));
        return res.status(403).json({
          status: 'fail',
          message: 'Your account has been suspended or deactivated.',
        });
      }

      req.user = user;
      return next();

    } catch (jwtError) {
      return res.status(401).json({
        status: 'fail',
        message: 'Invalid or expired credentials. Please log in again.',
      });
    }
  } catch (error) {
    next(error);
  }
};

protect.invalidateAuthCache = (id) => {
  if (id) authUserCache.delete(String(id));
};

module.exports = protect;
