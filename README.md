# ReWear

ReWear is a community clothing exchange web application where members list garments from their wardrobe, propose direct item-for-item swaps or points redemptions, track points in a ledger, and rate completed exchanges, supported by admin moderation for listings, accounts, and condition mismatch reports.

## Live demo

**https://rewear-2wtg.onrender.com**

- Try it with a sample member account: `clara_mends@example.com`, password `DemoSwap2026!` (sample accounts are locked, so they cannot be deleted or have their password changed).
- The backend runs on a free instance that sleeps when idle, so the first request after a quiet spell can take up to a minute.

## Screenshots

### Home page (before and after redesign)

| Desktop (1440px) - Before | Desktop (1440px) - After |
| --- | --- |
| ![Home page before redesign at 1440px](docs/screenshots/home-before-1440.png) | ![Home page after redesign at 1440px](docs/screenshots/home-after-1440.png) |

| Mobile (390px) - Before | Mobile (390px) - After |
| --- | --- |
| ![Home page before redesign at 390px](docs/screenshots/home-before-390.png) | ![Home page after redesign at 390px](docs/screenshots/home-after-390.png) |

### Application views (1440px, local `rewear_demo` data)

| Browse catalogue | Item detail |
| --- | --- |
| ![Browse catalogue at 1440px](docs/screenshots/browse-1440.png) | ![Item detail page at 1440px](docs/screenshots/item-detail-1440.png) |

| Swap detail | Points history |
| --- | --- |
| ![Swap detail page at 1440px](docs/screenshots/swap-detail-1440.png) | ![Points history page at 1440px](docs/screenshots/points-1440.png) |

## How points work

- **Welcome points**: Every newly registered member starts with `100` starter points recorded as a `bonus` entry in their points history. Uploading or listing a garment does not award points.
- **Listing point values**: When a garment is created, the server sets its `pointsValue` from category (`tops`: 50, `bottoms`: 60, `shoes`: 70, `dresses`: 80, `outerwear`: 100, `accessories`: 30) multiplied by condition (`new`: 1.0, `like-new`: 0.9, `good`: 0.7, `fair`: 0.5, `worn`: 0.3), rounded to an integer.
- **Holds on request**: Sending a points redemption request holds the garment's `pointsValue` from the requester's balance and reserves the garment. Sending a direct swap request holds any optional top-up points (between `0` and `wantedItem.pointsValue - offeredItem.pointsValue` when the offered garment is worth fewer points) and reserves both garments. Direct redemptions via `POST /api/swaps/redeem/direct` settle immediately.
- **Accept, decline, cancel, and expiry**:
  - **Accept**: The garment owner receives the held points (`received` transaction) and the involved garments are marked `swapped` or `redeemed`.
  - **Decline or cancel**: If the owner declines or the requester cancels while pending, involved garments return to `available` and held points return to the requester (`refund` transaction).
  - **Expiry**: Pending requests expire automatically after `3` days; expired requests return involved garments to `available` and refund held points to the requester.
- **Mismatch refunds**: Within `7` days of swap completion, a garment receiver who rates the item match as `no` opens a mismatch report. If an admin resolves the report with a refund, points are recovered from the sender (up to their available balance) and credited back to the reporter.

## Tech stack

- **Frontend**: React 19, Vite 7, React Router 7, Axios, self-hosted `@fontsource` fonts (`Playfair Display`, `Inter`, `Barlow`, `IBM Plex Mono`)
- **Backend**: Node.js 24 (`engines: 24.x`), Express 4, MongoDB with Mongoose 7
- **Auth & validation**: JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-validator`, `joi`
- **Uploads & security middleware**: `multer` with optional Cloudinary storage, `helmet`, `cors`, `express-rate-limit`
- **Testing & linting**: Jest 29, Supertest, `mongodb-memory-server`, Vitest 5, Testing Library, ESLint 9

## Run locally

### Prerequisites

- Node.js 24 (`node -v` / `engines: 24.x`)
- npm
- Running local MongoDB server (`mongodb://localhost:27017`)
- Optional: Cloudinary credentials for image uploads (in `development`, uploads fall back to a placeholder image URL when Cloudinary is not configured)

### 1. Clone and install dependencies

```bash
git clone https://github.com/omasolanki2763/rewear.git
cd rewear

cd backend
npm ci

cd ../frontend
npm ci
```

### 2. Configure backend environment variables

Copy `backend/env.example` to `backend/.env`:

```bash
# macOS / Linux / Git Bash
cd ../backend
cp env.example .env
```

```powershell
# PowerShell
cd ..\backend
Copy-Item env.example .env
```

Edit `backend/.env` and set:

- `MONGODB_URI=mongodb://localhost:27017/rewear_demo`
- `SEED_ADMIN_PASSWORD` to a private password of at least 12 characters (required by `npm run seed`)
- `JWT_SECRET` to a random hex string (you can generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)

### 3. Seed sample data (`rewear_demo`)

`npm run seed` erases existing documents before inserting sample records, so `seedGuard.js` refuses to run unless `MONGODB_URI` targets the `rewear_demo` database and `SEED_ADMIN_PASSWORD` is at least 12 characters.

```bash
cd backend
npm run seed
```

Sample accounts created in `rewear_demo`:

- Members (password printed by the script, `DemoSwap2026!`): `clara_mends@example.com`, `mia_rewears@example.com`, `noor_vintage@example.com`
- Admin: `admin@example.com` (password from `SEED_ADMIN_PASSWORD`)

The sample members are shared demo accounts: their password, username and account cannot be changed or deleted, so one visitor cannot lock out the next.

### 4. Start backend and frontend development servers

Start the backend API on `http://localhost:3001`:

```bash
cd backend
npm run dev
```

In a second terminal, start the frontend Vite dev server on `http://localhost:5173` (which proxies `/api` to `http://127.0.0.1:3001`):

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in a browser. The API health endpoint is `http://localhost:3001/api/health`.

## Tests

### Backend

```bash
cd backend
npm test
```

- Runs Jest with `mongodb-memory-server` and Supertest.

### Frontend

```bash
cd frontend
npm test
npm run lint
npm run build
```

- `npm test`: runs Vitest + Testing Library.
- `npm run lint`: runs ESLint.
- `npm run build`: builds the Vite production bundle in `frontend/dist`.

## Security notes

- **Rate limits**: `express-rate-limit` enforces `apiLimiter` across API routes, `authLimiter` on `/api/auth/register` and `/api/auth/login`, and `uploadLimiter` on `/api/upload/single` and `/api/upload/multiple`.
- **Allowlisted fields**: Listing writes (`pickCreatableItemFields` / `pickEditableItemFields`) and profile updates (`pickEditableProfileFields`) strip server-owned fields such as `pointsValue`, `status`, `isAdmin`, `points`, and `password`; member sub-routes enforce `auth` and `selfOrAdmin`.
- **Server-set points**: Listing point values, redemption costs, swap top-up limits, atomic balance holds (`points: { $gte: holdAmount }`), and atomic direct redemptions are calculated and enforced on the server.
- **Photo ownership**: Uploaded images are stored under per-user Cloudinary folders (`rewear/items/<userId>`) and validated by `toOwnListingPhotos` so listings can only attach URLs uploaded by the authenticated owner (or development placeholders outside production).
- **JWT secret guard**: When `NODE_ENV=production`, startup refuses to run if `JWT_SECRET` is unset, shorter than 32 characters, or starts with `your-`; passwords are hashed with `bcryptjs`, and `helmet` + an origin allowlist (`FRONTEND_URL`) protect responses.

## Photo credits

Sample garment photography licenses and photo attributions are listed in [frontend/public/demo-photos/CREDITS.md](frontend/public/demo-photos/CREDITS.md).

## Origin and team

ReWear started as Team 0818's entry at the Odoo Hackathon 2024. It has since been rebuilt and extended well beyond that prototype.


- **Om** - Full-stack development & project coordination
- **Swayam** - Backend development & API design
- **Darshan** - Frontend development & UI/UX
- **Arth** - Database design & system architecture

For backend-specific setup and API endpoint reference, see [backend/README.md](backend/README.md).
