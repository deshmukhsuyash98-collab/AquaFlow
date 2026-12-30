const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'aquaflowSecretKeyForWaterMonitoringPlatform2026';
const JWT_EXPIRATION = '24h';

function generateToken(username, role) {
  return jwt.sign(
    { sub: username, username, role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRATION }
  );
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

module.exports = {
  generateToken,
  verifyToken
};
