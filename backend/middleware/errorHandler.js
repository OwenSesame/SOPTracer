const errorHandler = (err, req, res, next) => {
  // Log full error server-side for debugging
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}:`, err.message);
  
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  
  // Never expose stack traces or internal error details to clients
  res.status(statusCode).json({
    message: process.env.NODE_ENV === 'production' 
      ? 'An unexpected error occurred.' 
      : err.message || 'Internal Server Error',
    // Stack traces ONLY in development, never in production
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
