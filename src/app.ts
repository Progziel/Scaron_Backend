import { appConfig, allRoutes, errorHandler, Server, logger } from "./imports";
import { createServer } from "http";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import "./cron/replicating";

export const app = express();
const httpServer = createServer(app);
export const io = new Server(httpServer);

const allowedOrigins = [
  "http://217.65.145.67",
  "https://eliosconnect.ca",
  "https://www.eliosconnect.ca",
];

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);

    // Allow listed production origins or any localhost/127.0.0.1 debug port
    const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    if (allowedOrigins.includes(origin) || isLocalhost) {
      return callback(null, true);
    }

    return callback(new Error(`Not allowed by CORS: ${origin}`));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true }));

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
