import express from "express";
import cors from "cors";
import healthCheckRoute from "./routes/healthCheckRoute.js";
import searchRoute from "./routes/searchRoute.js";
const app = express();
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : "*",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use("/api/v1/healthCheck", healthCheckRoute);
app.use("/api/v1", searchRoute);
export default app;
