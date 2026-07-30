import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Mongo DB connection Successful");
  } catch (err) {
    console.error("error connecting to MongoDB:", err.message);
    process.exit(1);
  }
};
export default connectDB;
