# TaskFlow — Collaborative Project Management Tool

A full-stack collaborative Project Management Tool inspired by Linear, Trello, and Asana, built for **CodeAlpha Full Stack Development — Task 3**.

## Technology Stack

- **Frontend**: React 19, Vite, JavaScript (ES Modules), HTML5, CSS3
- **Backend**: Node.js, Express.js 5, Socket.IO 4, Multer 2
- **Database**: MongoDB, Mongoose 9
- **Authentication**: JWT (`jsonwebtoken`), `bcryptjs`

## Project Structure

```text
A:\Codealpha3\
├── Client/                     # React + Vite frontend
│   ├── src/
│   │   ├── components/         # Reusable UI, Kanban, Modal, Topbar, Sidebar
│   │   ├── context/            # AuthContext & SocketContext
│   │   ├── pages/              # Login, Register, Dashboard, Projects, ProjectDetails, MyTasks, Team, Notifications, Settings
│   │   ├── services/           # Fetch API & domain services
│   │   ├── styles/             # Design tokens & responsive CSS
│   │   └── utils/              # Client-side History API router
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── Server/                     # Express + MongoDB + Socket.IO MVC backend
    ├── config/                 # MongoDB connection
    ├── controllers/            # Auth, Dashboard, Projects, Tasks, Comments, Notifications, Users
    ├── middleware/             # JWT protect, Multer upload, global error handler
    ├── models/                 # User, Project, Task, Comment, Notification, Activity
    ├── routes/                 # RESTful API routers
    ├── socket/                 # JWT-authenticated Socket.IO room handler
    ├── utils/                  # Role authorization & notification/activity helpers
    ├── .env.example
    ├── package.json
    └── server.js
```

## Environment Variables (`Server/.env`)

See `Server/.env.example`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/codealpha_pm_tool
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRE=7d
CLIENT_URL=http://localhost:5000
```

## Installation & Running (Windows PowerShell)

1. **Install Backend Dependencies**:
   ```powershell
   Set-Location A:\Codealpha3\Server
   npm.cmd install
   ```

2. **Install Frontend Dependencies**:
   ```powershell
   Set-Location A:\Codealpha3\Client
   npm.cmd install
   ```

3. **Start MongoDB** (ensure local MongoDB service is running on `127.0.0.1:27017`).

4. **Run Backend Server** (Terminal 1):
   ```powershell
   Set-Location A:\Codealpha3\Server
   npm.cmd run dev
   ```
   Backend runs on `http://localhost:5000`.

5. **Run Frontend Dev Server** (Terminal 2):
   ```powershell
   Set-Location A:\Codealpha3\Client
   npm.cmd run dev
   ```
   Frontend runs on `http://localhost:5173` with `/api`, `/uploads`, and `/socket.io` proxied to `http://localhost:5000`.

6. **Production Build**:
   ```powershell
   Set-Location A:\Codealpha3\Client
   npm.cmd run build
   ```
   Express (`Server/server.js`) automatically serves `Client/dist` in production.

## Key API Endpoints

- **Health**: `GET /api/health`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Dashboard**: `GET /api/dashboard/stats`, `GET /api/dashboard/projects`, `GET /api/dashboard/tasks`, `GET /api/dashboard/activity`
- **Projects & Team**: `GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/:id`, `POST /api/projects/:id/members`, `PATCH/DELETE /api/projects/:id/members/:userId`
- **Tasks**: `GET /api/tasks/my`, `GET /api/tasks/project/:projectId`, `POST /api/tasks`, `GET/PUT/DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/status`
- **Comments**: `GET/POST /api/comments/task/:taskId`, `PUT/DELETE /api/comments/:id`
- **Notifications**: `GET /api/notifications`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read`, `DELETE /api/notifications/:id`
- **Users**: `GET /api/users`, `PUT /api/users/profile`, `PUT /api/users/password`
