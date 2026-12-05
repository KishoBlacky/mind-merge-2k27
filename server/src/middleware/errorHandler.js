const multer = require('multer');
const { ZodError } = require('zod');
const { env } = require('../config/env');

function notFound(req, res) {
  res.status(404).json({ message: 'Route not found.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const msg = `Payment screenshot is too large. Maximum allowed size is ${env.upload.maxFileSizeMb} MB.`;
      return res.status(413).json({ message: msg, errors: { screenshot: msg } });
    }
    return res.status(400).json({ message: 'Invalid file upload.', errors: { screenshot: err.message } });
  }
  if (err instanceof ZodError) {
    const errors = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_';
      if (!errors[key]) errors[key] = issue.message;
    }
    return res.status(400).json({ message: 'Please correct the highlighted fields.', errors });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Malformed JSON body.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request body too large.' });
  if (err.message === 'Not allowed by CORS') return res.status(403).json({ message: 'Origin not allowed.' });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier.' });

  const status = err.status || 500;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    message: status >= 500 && env.isProd ? 'Something went wrong on our side. Please try again.' : err.message,
    ...(err.errors ? { errors: err.errors } : {}),
    ...(err.code && typeof err.code === 'string' ? { code: err.code } : {}),
  });
}

module.exports = { notFound, errorHandler };
