import swaggerJsdoc from "swagger-jsdoc";
import { API_VERSION, PORT } from "./envConfig.js";

const options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "SriKode — Portfolio & Blog API",
      version: "1.0.0",
      description:
        "Interactive REST API documentation for **SriKode** (Portfolio, Blog, Comments, YouTube Video Sync, Contact, Newsletter, CMS, and Analytics).\n\n" +
        "### Authentication\n" +
        "Admin endpoints require a JWT Bearer token. Obtain one via `POST /auth/login`, then click **Authorize** and paste the token (without the `Bearer ` prefix — Swagger adds it automatically, or copy the raw JWT).",
      contact: {
        name: "SriKode",
        url: process.env.APP_URL || "https://srikode.srikantsahu.in",
      },
    },
    servers: [
      {
        url: `/api/${API_VERSION}`,
        description: "Current host (relative)",
      },
      {
        url: `http://localhost:${PORT}/api/${API_VERSION}`,
        description: "Local development server",
      },
    ],
    tags: [
      { name: "Health", description: "Service health and API metadata" },
      { name: "Auth", description: "Admin authentication and session verification" },
      { name: "Blogs", description: "Public articles, drafts, scheduling, and image uploads" },
      { name: "Comments", description: "Guest blog comments and admin moderation" },
      { name: "Videos", description: "Cached YouTube videos and admin sync" },
      { name: "Contact", description: "Contact form submissions and inbox management" },
      { name: "Newsletter", description: "Newsletter subscriptions and subscriber management" },
      { name: "CMS", description: "Site sections, live stats, sponsors, and theme configuration" },
      { name: "Analytics", description: "Aggregated dashboard and demographic analytics" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter your JWT token (obtained from POST /auth/login)",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            message: { type: "string", example: "Error description" },
          },
        },
        SuccessMessage: {
          type: "object",
          properties: {
            success: { type: "boolean", example: true },
            message: { type: "string", example: "Operation completed successfully" },
          },
        },
        ContentBlock: {
          type: "object",
          required: ["type"],
          properties: {
            type: {
              type: "string",
              enum: [
                "heading",
                "paragraph",
                "code",
                "image",
                "callout",
                "tip",
                "warning",
                "quote",
                "list",
                "table",
                "video",
                "divider",
              ],
            },
            level: { type: "integer", example: 2 },
            text: { type: "string" },
            language: { type: "string", example: "javascript" },
            filename: { type: "string", example: "index.js" },
            code: { type: "string" },
            src: { type: "string" },
            alt: { type: "string" },
            caption: { type: "string" },
            variant: { type: "string", example: "info" },
            style: { type: "string", example: "unordered" },
            items: { type: "array", items: { type: "string" } },
            headers: { type: "array", items: { type: "string" } },
            rows: { type: "array", items: { type: "array", items: { type: "string" } } },
            url: { type: "string" },
          },
        },
        BlogInput: {
          type: "object",
          required: ["title", "excerpt", "category"],
          properties: {
            title: { type: "string", example: "Building REST APIs with Express 5" },
            slug: { type: "string", example: "building-rest-apis-express-5" },
            excerpt: { type: "string", example: "A practical guide to structuring Express 5 APIs." },
            description: { type: "string" },
            coverImage: { type: "string", example: "https://ik.imagekit.io/srikode/cover.webp" },
            category: { type: "string", example: "Backend" },
            tags: { type: "array", items: { type: "string" }, example: ["nodejs", "express"] },
            difficulty: { type: "string", enum: ["Beginner", "Intermediate", "Advanced"], default: "Beginner" },
            isPublished: { type: "boolean", default: false },
            scheduledAt: { type: "string", format: "date-time", nullable: true },
            isFeatured: { type: "boolean", default: false },
            adsEnabled: { type: "boolean", default: true },
            githubUrl: { type: "string" },
            content: { type: "array", items: { $ref: "#/components/schemas/ContentBlock" } },
            faq: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  answer: { type: "string" },
                },
              },
            },
            seo: {
              type: "object",
              properties: {
                title: { type: "string" },
                description: { type: "string" },
                keywords: { type: "array", items: { type: "string" } },
              },
            },
          },
        },
        Blog: {
          allOf: [
            { $ref: "#/components/schemas/BlogInput" },
            {
              type: "object",
              properties: {
                _id: { type: "string", example: "65f1a2b3c4d5e6f7a8b9c0d1" },
                viewCount: { type: "integer", example: 142 },
                readingTime: { type: "string", example: "5 min read" },
                createdAt: { type: "string", format: "date-time" },
                updatedAt: { type: "string", format: "date-time" },
              },
            },
          ],
        },
        Comment: {
          type: "object",
          properties: {
            _id: { type: "string" },
            blogId: { type: "string" },
            name: { type: "string", example: "Jane Doe" },
            email: { type: "string", format: "email", example: "jane@example.com" },
            text: { type: "string", example: "Great tutorial!" },
            isApproved: { type: "boolean", example: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        Video: {
          type: "object",
          properties: {
            _id: { type: "string" },
            videoId: { type: "string" },
            title: { type: "string" },
            description: { type: "string" },
            thumbnailUrl: { type: "string" },
            publishedAt: { type: "string", format: "date-time" },
            isHidden: { type: "boolean" },
          },
        },
        Contact: {
          type: "object",
          properties: {
            _id: { type: "string" },
            name: { type: "string", example: "John Smith" },
            email: { type: "string", format: "email", example: "john@example.com" },
            subject: { type: "string", example: "Project Inquiry" },
            message: { type: "string", example: "Hello, I would like to collaborate." },
            isRead: { type: "boolean", example: false },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        Subscriber: {
          type: "object",
          properties: {
            _id: { type: "string" },
            email: { type: "string", format: "email", example: "reader@example.com" },
            isActive: { type: "boolean", example: true },
            subscribedAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
  },
  apis: ["./src/routes/*.js", "./src/app.js"],
};

const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
