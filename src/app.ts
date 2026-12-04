import { appConfig, allRoutes, errorHandler, Server, logger } from "./imports";
import { createServer } from "http";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import "./cron/replicating";

export const app = express();
const httpServer = createServer(app);
export const io = new Server(httpServer);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true }));

const corsOptions = {
  origin: ["http://217.65.145.67", "http://localhost:5000", "https://eliosconnect.ca"],
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
app.use(cors(corsOptions));
// app.use(cors());

app.get("/", (req: Request, res: Response, next: NextFunction) => {
  res.send("<h1><U><I><B>Server is running...</U></I></B></h1>");
});

app.get("/health", (_req: Request, res: Response) => {
  const healthCheck = {
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
    nodeVersion: process.version,
    memoryUsage: {
      rss: `${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB`,
    },
  };

  res.status(200).json(healthCheck);
});

app.use("/", (req: Request, res: Response, next: NextFunction) => {
  req.io = io;
  next();
});

app.use("/api", allRoutes);

app.use(errorHandler);

httpServer.listen(appConfig.port, () => {
  logger(
    `Server is running on: ${appConfig.appUrl || "http://localhost:5000"}`
  );
});
