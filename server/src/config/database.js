import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';
import { WorkSchedule } from '../models/work-schedule.model.js';

mongoose.set('strictQuery', true);

async function migrateWorkScheduleIndexes() {
  try {
    const indexes = await WorkSchedule.collection.indexes();
    const legacyIndex = indexes.find(
      (index) => index.unique && index.key?.department === 1 && Object.keys(index.key).length === 1,
    );
    if (legacyIndex) {
      await WorkSchedule.collection.dropIndex(legacyIndex.name);
      logger.info(
        { index: legacyIndex.name },
        'Removed single-active-schedule database constraint',
      );
    }
    await WorkSchedule.collection.createIndex(
      { department: 1, active: 1, archivedAt: 1 },
      { name: 'work_schedule_availability' },
    );
  } catch (error) {
    if (error?.code !== 26 && error?.codeName !== 'NamespaceNotFound') throw error;
  }
}

export async function connectDatabase() {
  mongoose.connection.on('connected', () => logger.info('MongoDB connection established'));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB connection disconnected'));
  mongoose.connection.on('error', (error) =>
    logger.error({ err: error }, 'MongoDB connection error'),
  );

  await mongoose.connect(env.mongo.uri, {
    autoIndex: env.mongo.autoIndex,
    maxPoolSize: env.mongo.maxPoolSize,
    minPoolSize: env.mongo.minPoolSize,
    serverSelectionTimeoutMS: env.mongo.serverSelectionTimeoutMS,
  });

  await migrateWorkScheduleIndexes();

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] ?? 'unknown';
}
