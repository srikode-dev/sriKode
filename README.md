# 🚀 SriKode — Full-Stack Portfolio & Blog

SriKode is a production-grade, full-stack monorepo containing a modern personal portfolio, a fully-featured blog, a RESTful API backend, and a dedicated admin dashboard for content management.

## 🏗️ Architecture

The repository is structured as a monorepo containing three distinct applications:

- **/srikode-fe** (Frontend): The public-facing portfolio and blog built with Next.js (App Router) and Tailwind CSS.
- **/srikode-api** (Backend): The RESTful API built with Node.js, Express, and MongoDB. Handles blog posts, contact submissions, and admin authentication.
- **/srikode-admin** (Admin Dashboard): A secure, client-side dashboard built with React (Vite) for managing blog posts, categories, and viewing contact messages.

## 💻 Tech Stack

### Frontend (srikode-fe)
- **Framework:** Next.js (App Router)
- **Styling:** Tailwind CSS
- **Smooth scrolling:** Lenis
- **Code highlighting:** Prism
- **Icons:** Lucide React
- **Deployment:** Vercel

### Backend (srikode-api)
- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB (Mongoose)
- **Media Storage:** ImageKit
- **Security:** Helmet, express-rate-limit, express-mongo-sanitize, hpp, xss-sanitizer
- **Email:** Resend
- **Logging:** Winston
- **Deployment:** Vercel (Serverless Functions)

### Admin (srikode-admin)
- **Framework:** React + Vite
- **Routing:** React Router v7
- **State Management:** Zustand
- **Charts:** Recharts, react-simple-maps
- **Deployment:** Vercel

---

## 🛠️ Local Development Setup

### 1. Prerequisites
- Node.js (v18 or higher)
- pnpm (Package Manager)
- MongoDB account (Atlas or local)
- ImageKit account (for image hosting)

### 2. Installation
Clone the repository and install dependencies in all three folders:

```bash
git clone https://github.com/srikode-dev/sriKode.git
cd sriKode

# Install API dependencies
cd srikode-api && pnpm install

# Install Frontend dependencies
cd ../srikode-fe && pnpm install

# Install Admin dependencies
cd ../srikode-admin && pnpm install
```

### 3. Environment Variables
You need to set up `.env` files in each of the three directories.

**srikode-api/.env:**
```env
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_super_secret_jwt_key
CLIENT_URLS=http://localhost:3000,http://localhost:5173
IMAGEKIT_PUBLIC_KEY=your_imagekit_public_key
IMAGEKIT_PRIVATE_KEY=your_imagekit_private_key
IMAGEKIT_URL_ENDPOINT=your_imagekit_url_endpoint
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD_HASH=bcrypt_hash_of_your_admin_password
APP_URL=http://localhost:3000
RESEND_API_KEY=your_resend_key
RESEND_FROM_EMAIL=hello@yourdomain.com
YOUTUBE_API_KEY=your_youtube_key
YOUTUBE_CHANNEL_ID=your_channel_id
# Optional
BOT_LOG_SECRET=same_value_as_the_website   # protects the bot-visit log
API_DOCS=on                                 # show /api-docs in production too
CRON_SECRET=secret_for_scheduled_jobs
SOCIAL_SECRET_KEY=key_for_stored_social_tokens
```

**srikode-fe/.env:**
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# Optional
NEXT_PUBLIC_ADSENSE_CLIENT_ID=ca-pub-xxxxxxxx
BOT_LOG_SECRET=same_value_as_the_api
```

**srikode-admin/.env:**
```env
VITE_API_URL=http://localhost:5000/api/v1
VITE_CLIENT_URL=http://localhost:3000   # the public website, used for post links and previews
```

In production the API refuses to start without `JWT_SECRET` and `MONGO_URI`.

### 4. Running the Applications

#### Option A: Run all applications concurrently with a single command (Recommended)
From the root directory:
```bash
pnpm dev
```
This runs `srikode-api`, `srikode-admin`, and `srikode-fe` simultaneously with distinct colored labels (`[API]`, `[ADMIN]`, `[FE]`).

#### Option B: Run individual applications separately
```bash
# Terminal 1: Run Backend API
pnpm dev:api   # or: cd srikode-api && pnpm dev

# Terminal 2: Run Frontend
pnpm dev:fe    # or: cd srikode-fe && pnpm dev

# Terminal 3: Run Admin Dashboard
pnpm dev:admin # or: cd srikode-admin && pnpm dev
```

- **Frontend:** `http://localhost:3000`
- **Admin:** `http://localhost:5173`
- **API:** `http://localhost:5000` (API docs at `/api-docs` locally)

### 5. Checks before committing

```bash
cd srikode-api && pnpm lint && pnpm test   # lint + quick tests (no database needed)
cd ../srikode-fe && pnpm lint
cd ../srikode-admin && pnpm lint
```

---

## 🚀 Deployment (Vercel)

This monorepo is optimized for deployment on Vercel using a **Production Branch** strategy. 

Day-to-day work goes on `main`. Vercel only deploys the `production` branch, so a release is: merge `main` into `production` and push it. Deploy the API and admin together when a change touches both.

1. Push your code to the `production` branch on GitHub.
2. In Vercel, create 3 separate projects connected to the same GitHub repository.
3. For each project, configure the **Root Directory**:
   - Project 1 Root: `srikode-api` (Framework: Other)
   - Project 2 Root: `srikode-fe` (Framework: Next.js)
   - Project 3 Root: `srikode-admin` (Framework: Vite)
4. Add the respective Environment Variables to each Vercel project.
5. In Vercel Settings -> Git, set the **Production Branch** to `production`.

*Note: The API and Admin folders contain custom `vercel.json` files to automatically configure Vercel Serverless Functions and Single Page Application routing.*

---

## 🛡️ Production Security & Reliability Features

- **Graceful Shutdown:** The API correctly handles `SIGTERM` and `SIGINT` signals to close MongoDB connections gracefully outside of Vercel.
- **XSS & NoSQL Injection Protection:** Aggressive input sanitization middlewares on all API routes.
- **Rate Limiting:** Prevents brute-force and DDoS attacks.
- **Content Security Policy (CSP):** The website (Next.js headers) and the admin (`vercel.json`) both control which sources can load.
- **Safe input:** Post fields are allow-listed, ids are checked before reaching the database, and form fields have length limits.
- **Signed links:** Preview and newsletter links are signed and expire.

---

*Designed and Built by SriKode*