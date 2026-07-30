import { Router } from "express";
import healthCheck from "../controllers/healthCheckController.js";
const HealthCheckRouter = Router();

HealthCheckRouter.get("/health", healthCheck);
export default HealthCheckRouter;
