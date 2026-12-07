import mongoose from 'mongoose';

/**
 * Connects to MongoDB using MONGO_URI.
 * Logs a warning instead of exiting if MongoDB is unavailable so the
 * Coming Soon page can still be served while the database is being provisioned.
 */
export async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.warn('[DB] MONGO_URI not set. Skipping MongoDB connection.');
    return false;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[DB] MongoDB connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.warn(`[DB] MongoDB connection unavailable: ${error.message}`);
    return false;
  }
}
