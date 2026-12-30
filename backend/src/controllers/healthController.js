exports.healthCheck = (req, res) => {
  res.json({
    status: 'UP',
    message: 'AquaFlow backend service is operational',
    timestamp: Date.now()
  });
};
