import app from "./app.js";
import connectDB from "../../../src/db/connection.js";
import { getIndexBundle } from "./bootstrap.js";
const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    // Connect MongoDB
    await connectDB();

    // Build the in-memory index
    await getIndexBundle();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server");
    console.error(error);

    process.exit(1);
  }
}

startServer();
