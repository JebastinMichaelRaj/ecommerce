const mongoose = require('mongoose');
const env = require('./env');
const logger = require('../utils/logger');

async function connectDB(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  logger.info(`MongoDB connected: ${mongoose.connection.host}`);
}

module.exports = connectDB;
