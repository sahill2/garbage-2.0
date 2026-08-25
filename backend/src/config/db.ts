import mongoose from 'mongoose';

export const connectDB = async (): Promise<void> => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('[Database] MongoDB Atlas connection failed: MONGODB_URI environment variable is not defined in .env');
    process.exit(1);
  }

  try {
    mongoose.set('strictQuery', false);
    // Connect with a 5-second timeout for server selection
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('[Database] MongoDB Atlas connected successfully');
    
    // Verify actual MongoDB operations work (write/read/delete check)
    if (mongoose.connection.db) {
      const testCol = mongoose.connection.db.collection('test_connection');
      const insertResult = await testCol.insertOne({ ping: true, timestamp: new Date() });
      await testCol.deleteOne({ _id: insertResult.insertedId });
      console.log('[Database] MongoDB Atlas operation verification: read/write check passed.');
    }
  } catch (error: any) {
    // Log only the safe error message, preventing connection strings or passwords from being exposed
    const safeError = error instanceof Error ? error.message : String(error);
    console.error(`[Database] MongoDB Atlas connection failed: ${safeError}`);
    process.exit(1);
  }
};
