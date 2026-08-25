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

      // Safe migration: ensure existing drivers and admins have emailVerified = true
      const usersCol = mongoose.connection.db.collection('users');
      const result = await usersCol.updateMany(
        { 
          role: { $in: ['DRIVER', 'ADMIN', 'driver', 'admin'] },
          emailVerified: { $exists: false }
        },
        { $set: { emailVerified: true } }
      );
      if (result.modifiedCount > 0) {
        console.log(`[Database Migration] marked ${result.modifiedCount} existing drivers/admins as emailVerified.`);
      }
    }
  } catch (error: any) {
    // Log only the safe error message, preventing connection strings or passwords from being exposed
    const safeError = error instanceof Error ? error.message : String(error);
    console.error(`[Database] MongoDB Atlas connection failed: ${safeError}`);
    process.exit(1);
  }
};
