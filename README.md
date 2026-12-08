# HostelHub — Hostel Management System (MERN Stack)

**Live Demo:** https://hostel-management-system-seven-smoky.vercel.app  
**API Health Check:** https://hostel-management-system-seven-smoky.vercel.app/api/health  

A clean, modern, and responsive **Hostel Management System** built with **React, Tailwind CSS, Node.js, Express.js, and MongoDB (Mongoose)** for managing hostel students, room allocations, and monthly fee payments.

## Features

- **Admin Authentication:** Secure JWT-based login & logout (`bcryptjs` password hashing, protected API endpoints, protected React Router routes).
- **Dashboard Overview:** Summary cards for Total Students, Total Rooms, Available Rooms, Occupied Rooms, Pending Fees, visual bed occupancy & fee collection progress bars, and recent activity tables.
- **Student Management:** Add, view, edit, delete, and search students by name, Student ID, email, or course with assigned room tracking.
- **Room Management:** Add, update, delete rooms, filter by `Available` / `Occupied`, assign or unassign students with strict room capacity validation.
- **Fee Management:** Record monthly student fee payments, track `Paid` vs `Pending` dues, filter by student or payment status, and toggle payment status with automatic transaction ID & timestamp tracking.

## Tech Stack

- **Frontend:** React.js (Vite), JavaScript, HTML5/CSS3, React Router DOM, Axios, Tailwind CSS
- **Backend:** Node.js, Express.js, REST APIs, JWT (`jsonwebtoken`), `bcryptjs`, CORS
- **Database:** MongoDB & Mongoose (includes a zero-config Mongoose-compatible in-memory fallback when `MONGO_URI` is not set for quick local/demo evaluation)

## Project Structure

```text
hostel-management-system/
├── api/
│   └── index.js                # Vercel serverless Express entry point
├── client/                     # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/         # Layout, Sidebar, ProtectedRoute, StatCard, Modal
│   │   ├── context/            # AuthContext (JWT state & session verification)
│   │   ├── pages/              # Login, Dashboard, Students, Rooms, Fees
│   │   └── services/           # Axios instance with JWT interceptor
│   └── package.json
├── server/                     # Node.js + Express + Mongoose backend
│   ├── config/                 # MongoDB connector & zero-config memory store
│   ├── controllers/            # Auth, Dashboard, Student, Room, Fee logic
│   ├── middleware/             # Auth guard, request validation, error handler
│   ├── models/                 # Admin, Student, Room, Fee schemas
│   ├── routes/                 # Modular REST API routes
│   ├── tests/                  # Automated API test suite
│   └── utils/                  # JWT helper, room occupancy sync, auto-seeder
├── vercel.json                 # Vercel SPA + API rewrite configuration
└── package.json                # Root build & serverless runtime dependencies
```

## Getting Started Locally

### 1. Install Dependencies

```bash
npm install
npm run install:all
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` inside `server/` (and root if running locally):

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/hostel_management
JWT_SECRET=your_super_secret_jwt_key
```

> If `MONGO_URI` is omitted, the backend automatically starts with its zero-config in-memory store seeded with realistic sample data. For persistent production storage, supply a MongoDB Atlas connection string in `MONGO_URI`.

### 3. Run Backend & Frontend

Terminal 1 (Backend on port `5000`):
```bash
npm run server
```

Terminal 2 (Frontend on port `5173`):
```bash
npm run client
```

### 4. Run Automated Tests & Production Build

```bash
npm test
npm run build
```

## Demo Admin Credentials

- **Email:** `admin@hostelhub.com`
- **Password:** `admin123`

## REST API Endpoints

| Module | Endpoint | Description |
| --- | --- | --- |
| Health | `GET /api/health` | Service and database health check |
| Auth | `POST /api/auth/login` | Authenticate admin and return JWT |
| Auth | `GET /api/auth/me` | Get authenticated admin profile |
| Auth | `POST /api/auth/logout` | Logout session |
| Dashboard | `GET /api/dashboard` | Summary statistics and recent records |
| Students | `GET /api/students` | List/search students (`?search=`) |
| Students | `POST /api/students` | Create student (checks room capacity) |
| Students | `PUT /api/students/:id` | Update student & sync room occupancy |
| Students | `DELETE /api/students/:id` | Delete student & associated fee records |
| Rooms | `GET /api/rooms` | List/filter rooms (`?status=&search=`) |
| Rooms | `POST /api/rooms` | Add room |
| Rooms | `PUT /api/rooms/:id` | Update room (prevents shrinking below occupants) |
| Rooms | `DELETE /api/rooms/:id` | Delete room (blocked if occupied) |
| Rooms | `POST /api/rooms/:id/assign` | Assign student to room (enforces capacity) |
| Rooms | `POST /api/rooms/:id/unassign` | Unassign student from room |
| Fees | `GET /api/fees` | List/filter fee records (`?status=&studentId=&search=`) |
| Fees | `POST /api/fees` | Record fee payment or pending due |
| Fees | `PUT /api/fees/:id` | Update fee / toggle `Paid` or `Pending` status |
| Fees | `DELETE /api/fees/:id` | Delete fee record |
