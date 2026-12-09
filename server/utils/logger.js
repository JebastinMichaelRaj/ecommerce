const winston = require('winston');

const isProd = process.env.NODE_ENV === 'production';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (isProd ? 'info' : 'debug'),
  silent: process.env.NODE_ENV === 'test',
  format: isProd
    ? winston.format.combine(winston.format.timestamp(), winston.format.errors({ stack: true }), winston.format.json())
    : winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp({ format: 'HH:mm:ss' }),
        winston.format.errors({ stack: true }),
        winston.format.printf(({ timestamp, level, message, stack }) => `${timestamp} ${level} ${stack || message}`)
      ),
  transports: [new winston.transports.Console()],
});

logger.stream = { write: (msg) => logger.http(msg.trim()) };

module.exports = logger;
