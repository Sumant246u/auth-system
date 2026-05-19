# Auth System

A Node.js REST API for user authentication with JWT access tokens, refresh-token sessions stored in MongoDB, role-based access control, and account lockout after failed login attempts.

Built with **Express 5**, **MongoDB** (Mongoose), and **httpOnly cookies** so tokens are not exposed to client-side JavaScript.

---

## Features

| Feature | Status |
|--------|--------|
| User registration & login | Implemented |
| JWT access + refresh tokens (cookies) | Implemented |
| Session tracking (device, IP) | Implemented |
| Token refresh & logout | Implemented |
| Password reset (token flow) | Implemented |
| Role-based routes (`user` / `admin`) | Implemented |
| Account lockout (5 failed attempts → 15 min) | Implemented |
| Helmet, CORS, secure cookies in production | Implemented |
| Request validation (Zod) | Schema defined, not yet applied to routes |
| Rate limiting | Middleware defined, not yet applied |
| MFA (TOTP) | Model fields present; not wired |
| Google OAuth | Dependencies present; not wired |
| Email delivery for reset links | Dependencies present; not wired |
| Audit logging | Model present; not wired |

---

## Tech Stack

- **Runtime:** Node.js (ES modules)
- **Framework:** Express 5
- **Database:** MongoDB via Mongoose
- **Auth:** JSON Web Tokens (`jsonwebtoken`), `bcrypt` for passwords
- **Security:** Helmet, CORS, httpOnly cookies, express-rate-limit (ready to use)
- **Logging:** Winston (file transport configured)
- **Validation:** Zod (schemas in `src/validation/`)

---

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ (20+ recommended)
- [MongoDB](https://www.mongodb.com/) — local instance or [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
- A frontend app on the origin you set as `CLIENT_URL` (cookies require matching CORS + `credentials: true`)

---

## Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/auth-system.git
cd auth-system
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example file and fill in your values:

```bash
cp .env.example .env
```

See [Environment variables](#environment-variables) below. **Never commit `.env`** — it is listed in `.gitignore`.

### 4. Start the server

**Development** (auto-restart with nodemon):

```bash
npm run dev
```

**Production:**

```bash
npm start
```

The API listens on `PORT` (default `5000`). You should see `MongoDB Connected` and `Server running on port ...` in the console.

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | HTTP port (default: `5000`) |
| `NODE_ENV` | No | Set to `production` for secure cookies |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_ACCESS_SECRET` | Yes | Secret for signing access tokens (15 min) |
| `JWT_REFRESH_SECRET` | Yes | Secret for signing refresh tokens (7 days) |
| `CLIENT_URL` | Yes | Allowed CORS origin (e.g. `http://localhost:5173`) |
| `EMAIL_USER` | No | SMTP/email user (future password-reset emails) |
| `EMAIL_PASS` | No | SMTP/email password or app password |

Generate strong secrets for production:

```bash
openssl rand -hex 32
```

---

## Project Structure

```
auth-system/
├── src/
│   ├── app.js                 # Express app, middleware, route mounting
│   ├── server.js              # DB connection & server start
│   ├── controllers/
│   │   └── auth.controller.js # Register, login, refresh, logout, reset
│   ├── middleware/
│   │   ├── auth.middleware.js      # JWT cookie verification
│   │   ├── authorize.middleware.js # Role-based access
│   │   └── ratelimit.js            # Rate limiter (to be applied)
│   ├── model/
│   │   ├── User.js
│   │   ├── Session.js
│   │   └── AuditLog.js
│   ├── routes/
│   │   └── auth.routes.js
│   ├── utils/
│   │   ├── generateToken.js
│   │   └── logger.js
│   └── validation/
│       └── auth.validation.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## API Reference

Base path: `/api/auth`

All protected routes expect the `accessToken` cookie set by login. Send requests with `credentials: 'include'` from the browser (or forward cookies from your HTTP client).

### Public routes

#### Register

`POST /api/auth/register`

**Body:**

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "securepassword"
}
```

**Responses:** `201` success · `400` user already exists · `500` server error

---

#### Login

`POST /api/auth/login`

**Body:**

```json
{
  "email": "jane@example.com",
  "password": "securepassword"
}
```

**Responses:** `200` + sets `accessToken` and `refreshToken` cookies · `400` invalid credentials · `423` account locked · `500` server error

**Lockout:** After 5 failed attempts, the account is locked for 15 minutes.

---

#### Refresh access token

`POST /api/auth/refresh`

Uses the `refreshToken` cookie. Rotates both tokens and updates the session in the database.

**Responses:** `200` · `401` missing/invalid token or session

---

#### Logout

`POST /api/auth/logout`

Clears cookies and deletes the session for the current refresh token.

**Responses:** `200` · `500` server error

---

#### Forgot password

`POST /api/auth/forgot-password`

**Body:**

```json
{
  "email": "jane@example.com"
}
```

**Responses:** `200` with reset token in body (development-style; production should email a link only) · `404` user not found

Token expires in **15 minutes**.

---

#### Reset password

`POST /api/auth/reset-password/:token`

**Body:**

```json
{
  "password": "newsecurepassword"
}
```

**Responses:** `200` success · `400` invalid or expired token

---

### Protected routes

Requires valid `accessToken` cookie (`authMiddleware`).

#### Get profile

`GET /api/auth/profile`

Returns the decoded JWT payload (`id`, `role`, etc.).

**Responses:** `200` · `401` unauthorized

---

#### Delete user (admin only)

`DELETE /api/auth/users/:id`

Requires role `admin` (`authorize("admin")`).

**Responses:** `200` · `403` forbidden · `401` unauthorized

---

## Authentication Flow

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant DB

    Client->>API: POST /login (email, password)
    API->>DB: Verify user, create Session
    API-->>Client: Set accessToken + refreshToken cookies

    Client->>API: GET /profile (cookies)
    API->>API: Verify accessToken
    API-->>Client: User payload

    Client->>API: POST /refresh (refreshToken cookie)
    API->>DB: Validate session, rotate tokens
    API-->>Client: New cookies

    Client->>API: POST /logout
    API->>DB: Delete session
    API-->>Client: Clear cookies
```

| Token | Lifetime | Storage |
|-------|----------|---------|
| Access token | 15 minutes | httpOnly cookie |
| Refresh token | 7 days | httpOnly cookie + `Session` collection |

In production (`NODE_ENV=production`), cookies use `secure: true` and `sameSite: strict`.

---

## Frontend Integration

Example with `fetch`:

```javascript
const API_BASE = "http://localhost:5000/api/auth";

await fetch(`${API_BASE}/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify({ email, password }),
});
```

Your frontend origin must exactly match `CLIENT_URL`, and CORS is configured with `credentials: true`.

---

## Security Notes

- Passwords are hashed with **bcrypt** (10 rounds).
- Tokens are stored in **httpOnly** cookies, not `localStorage`.
- Use **strong, unique** `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in production.
- Rotate secrets and database credentials if they were ever committed or shared.
- Before publishing to GitHub, confirm `.env` is not tracked: `git status` should not list `.env`.
- The forgot-password endpoint currently returns the reset token in the JSON response; replace with email-only delivery before production.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start with nodemon (development) |
| `npm start` | Start with Node (production) |
| `npm test` | Not configured yet |

---

## Roadmap

Planned enhancements (dependencies and models already partially in place):

- Apply Zod validation on register/login routes
- Attach rate limiter to auth endpoints
- Send password-reset emails via Nodemailer
- Google OAuth (Passport)
- TOTP MFA with Speakeasy + QR codes
- Audit log writes for sensitive actions

---

## Publishing to GitHub

1. Create a new repository on GitHub (empty, no README if you use this one).
2. Ensure `.env` is **not** staged:

   ```bash
   git status
   ```

3. Initialize and push (if not already a git repo):

   ```bash
   git init
   git add .
   git commit -m "Initial commit: auth API with JWT sessions"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/auth-system.git
   git push -u origin main
   ```

4. Add repository topics on GitHub: `nodejs`, `express`, `jwt`, `mongodb`, `authentication`.

---

## License

ISC

---

## Author

Update `package.json` `author` field and this section with your name and links when you publish the repository.
