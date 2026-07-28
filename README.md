# Jagan's Portfolio App

Full-stack portfolio website for Jagan Rao, video editor and content creator.

The public portfolio is visible to everyone. Messaging, file sharing, payment requests, final-edit delivery, and the admin dashboard require Google login.

## Current Stack

- Frontend: React, Vite, JavaScript, CSS
- Backend: Node.js, Express
- Authentication: Google OAuth / Google Identity Services
- Sessions: JWT
- Database: MongoDB when configured, local JSON fallback for development
- File uploads: original-quality uploads with `multer`, no compression
- Security: Helmet, CORS, rate limiting, encrypted message/file metadata
- Payments: QR-code UPI payment flow

## Required Accounts

1. Google Cloud account for OAuth login.
2. MongoDB Atlas account, recommended for production.
3. Payment QR code image for UPI scan-and-pay.

Clerk is not used in this version. The app uses direct Google OAuth so the backend can verify Google ID tokens and keep the admin/client roles in your own database.

<img width="1917" height="917" alt="image" src="https://github.com/user-attachments/assets/3337c395-fa81-4dea-a543-4c0e7b06449c" />
<img width="1916" height="912" alt="image" src="https://github.com/user-attachments/assets/ab193f32-46b5-41cf-8e72-c1f468840ba4" />
<img width="1917" height="907" alt="image" src="https://github.com/user-attachments/assets/8f945036-5baa-4256-8386-6b7e6daad2ee" />
<img width="1903" height="913" alt="image" src="https://github.com/user-attachments/assets/c6a9a2ba-1157-453f-9900-3ae035605827" />
<img width="1912" height="933" alt="image" src="https://github.com/user-attachments/assets/59993088-e418-4743-9d47-9789dcfe9087" />






## Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. Open `APIs & Services` > `OAuth consent screen`.
4. Configure the app name, support email, and developer contact email.
5. Open `APIs & Services` > `Credentials`.
6. Create `OAuth client ID`.
7. Select `Web application`.
8. Add these Authorized JavaScript origins:

```text
http://localhost:5173
http://127.0.0.1:5173
```

9. If you deploy later, also add your real production domain, for example:

```text
https://yourdomain.com
```

10. Copy the OAuth Client ID into `.env` as both:

```text
GOOGLE_CLIENT_ID=your-google-client-id
VITE_GOOGLE_CLIENT_ID=your-google-client-id
```

If you see this error:

```text
GSI_LOGGER: The given origin is not allowed for the given client ID.
```

It means the URL currently opening the site is missing from Google OAuth Authorized JavaScript origins. Add the exact origin, including protocol and port. For local Vite, that is usually `http://localhost:5173`.

## MongoDB Setup

For production, use MongoDB Atlas.

1. Create an account at [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a free cluster.
3. Create a database user.
4. Add your IP address to Network Access.
5. Copy the connection string.
6. Add it to `.env`:

```text
MONGODB_URI=mongodb+srv://username:password@cluster-url/jagan_rao_portfolio
MONGODB_DB=jagan_rao_portfolio
```

If `MONGODB_URI` is empty, the app uses `server/data/db.json` for local development.

## JWT And Encryption Setup

Generate strong random values and put them in `.env`:

```text
JWT_SECRET=use-a-long-random-secret
DATA_ENCRYPTION_KEY=use-32-or-more-random-characters
```

`JWT_SECRET` signs user sessions. `DATA_ENCRYPTION_KEY` encrypts message text and file metadata.

## Payment Setup

The payment page uses a QR-code-only UPI flow. The active payment QR image is:

```text
public/portfolio/payment-qr.png
```

Clients scan the QR code with any UPI app and confirm completion in the portal. The app then marks the request as paid and hides the payment screen.

True automatic payment confirmation is not possible from a static QR image alone. To make confirmation fully automatic in production, connect a payment provider or banking API that supports server-side callbacks, then update `server/routes/message.routes.js` to mark the matching payment request as paid from a verified webhook event.

## Admin Account

This email always opens the admin dashboard after Google login:

```text
jaganrao.1008@gmail.com
```

You can add more admin emails with comma separation:

```text
ADMIN_EMAILS=jaganrao.1008@gmail.com,anotheradmin@gmail.com
```

All other Google users become clients.

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env` from `.env.example`:

```bash
copy .env.example .env
```

3. Fill these minimum values:

```text
PORT=4000
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-with-long-random-secret
DATA_ENCRYPTION_KEY=replace-with-32-plus-random-characters
GOOGLE_CLIENT_ID=your-google-client-id
VITE_GOOGLE_CLIENT_ID=your-google-client-id
ADMIN_EMAILS=jaganrao.1008@gmail.com
```

4. Start the app:

```bash
npm run dev
```

5. Open:

```text
http://localhost:5173
```

The backend runs at:

```text
http://localhost:4000
```

## How To Use

1. Visitors can view the portfolio without login.
2. Visitors click login and sign in with Google.
3. If the email is `jaganrao.1008@gmail.com`, the admin dashboard opens.
4. Other users see the client chat dashboard.
5. Clients can send messages and upload original-quality files.
6. Admin can reply, request 50% advance, request remaining 50%, and upload final edits.
7. Final edit downloads are blocked for clients until both payment milestones are marked paid.
8. Admin dashboard shows earnings, clients, edits, average monthly income, AI-style suggestions, and motivation quotes.

## Important Notes

- Google OAuth will fail unless the exact site origin is added in Google Cloud.
- File uploads are stored in `server/data/uploads` during local development.
- Local JSON data is for development. Use MongoDB Atlas for production.
- Use HTTPS in production.
- Keep `.env` private. Never commit real secrets.
