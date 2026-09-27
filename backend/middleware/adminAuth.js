const auth = require('./auth');

const adminAuth = (req, res, next) => {
  // First run the standard auth middleware
  auth(req, res, () => {
    // Then verify admin role
    if (req.user && req.user.role === 'admin') {
      next();
    } else {
      res.status(403).json({ message: 'Access denied. Admin only.' });
    }
  });
};

module.exports = adminAuth;
