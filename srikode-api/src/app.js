import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import logger, { logStream } from "./config/logger.js";
import { API_VERSION } from "./config/envConfig.js";
import corsOptions from "./config/cors.js";
import swaggerSpec from "./config/swagger.js";
import router from "./routes/index.js";
import errorHandler from "./middlewares/errorHandler.js";
import mongoSanitize from "express-mongo-sanitize";
import { xss } from "express-xss-sanitizer";
import hpp from "hpp";
import { APP_URL } from "./config/envConfig.js";
import { globalLimiter, readLimiter } from "./middlewares/rateLimiter.js";
const app = express();
const apiVersion = API_VERSION;

const showApiDocs = process.env.NODE_ENV !== "production" || process.env.API_DOCS === "on";

// Trust reverse proxy (Vercel, Cloudflare, Nginx, AWS)
// One proxy hop (Vercel), which sets X-Forwarded-For itself, so req.ip is the real visitor IP
// and a client can't fake its IP to dodge rate limits.
app.set("trust proxy", 1);

// security middleware (relax CSP only for Swagger UI assets)
app.use((req, res, next) => {
  if (req.path.startsWith("/api-docs")) {
    return helmet({ contentSecurityPolicy: false })(req, res, next);
  }
  return helmet()(req, res, next);
});

//logger middleware
app.use(morgan("combined", { stream: logStream }));

//cors Middleware
app.use(cors(corsOptions));

//body parser middleware
app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  }),
);

// Data sanitization against NoSQL query injection
app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  if (req.params) mongoSanitize.sanitize(req.params);
  if (req.query) mongoSanitize.sanitize(req.query);
  next();
});

// Data sanitization against XSS (Whitelist fields that need to retain HTML/special characters)
app.use(xss({ allowedKeys: ['content', 'faq', 'title', 'excerpt', 'category', 'description', 'seo', 'seo.title', 'seo.description', 'seo.keywords', 'tags', 'socialCaption', 'credentials', 'author'] }));

// Prevent HTTP parameter pollution
app.use(hpp());

// Apply global rate limiting
app.use(readLimiter);
app.use(globalLimiter);

// health route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    name: "SriKode — Portfolio API",
    description:
      "WOW its Working",
    version: `api/${apiVersion}`,
    status: "🟢 I am Online",
    docs: `Use /api/${apiVersion}/ to access the API endpoints.`,
    ...(showApiDocs ? { swaggerDocs: "/api-docs", openApiSpec: "/api-docs.json" } : {}),
    author: {
      name: "SriKode",
      website: APP_URL || "https://srikode.srikantsahu.in",
      github: "https://github.com/srikode",
    },
    timestamp: new Date().toISOString(),
  });
});

// Swagger OpenAPI JSON & Interactive UI: on your own machine only. On the live server it would
// list every admin route for anyone; set API_DOCS=on there to show it anyway.
if (showApiDocs) {
  app.get("/api-docs.json", (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.send(swaggerSpec);
  });
  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      explorer: true,
      customSiteTitle: "SriKode API Docs",
    })
  );
}

// api routes
app.use(`/api/${apiVersion}`, router);

app.use(errorHandler);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route Not Found",
  });
});

export default app;
