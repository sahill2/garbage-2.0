import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { VehicleModel } from '../models/Vehicle';

dotenv.config();

const run = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('Error: MONGODB_URI not defined');
    process.exit(1);
  }

  try {
    await mongoose.connect(uri);
    const count = await VehicleModel.countDocuments();
    console.log(`Total vehicles in database: ${count}`);

    const vehicles = await VehicleModel.find({});
    console.log('--- VEHICLES ---');
    console.log(JSON.stringify(vehicles, null, 2));
    console.log('----------------');

    await mongoose.connection.close();
  } catch (e: any) {
    console.error('Error:', e.message);
    process.exit(1);
  }
};

run();
