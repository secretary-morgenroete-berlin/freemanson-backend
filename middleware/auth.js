const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(403).json({message: 'Access denied. No token provided.'});

  const token = authHeader.split(' ')[1]; // "Bearer <token>"
  if (!token) return res.status(403).json({message: 'Access denied. No token found.'});

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({message: 'Invalid or expired token.'});
    req.user = decoded; // store user info
    next();
  });
}

function verifyAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({message: 'Access denied. Admins only.'});
  }
  next();
}

module.exports = { verifyToken, verifyAdmin };
