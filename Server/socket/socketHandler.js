const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Project = require('../models/Project');
const { isProjectMember } = require('../utils/projectAuth');

let ioInstance = null;

/**
 * Initialize Socket.IO with JWT authentication and authorized project rooms.
 */
function initSocket(httpServer) {
  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5000')
    .split(',')
    .map((o) => o.trim());
  if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173');
  }

  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  // Authenticate every socket connection via JWT
  ioInstance.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.split(' ')[1]
          : null);

      if (!authToken) {
        return next(new Error('Authentication token is required'));
      }

      const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return next(new Error('User account not found'));
      }

      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    socket.join(`user:${userId}`);

    socket.on('project:join', async (projectId) => {
      try {
        if (!projectId) return;
        const project = await Project.findById(projectId).select('owner members');
        if (!project || !isProjectMember(project, userId)) {
          socket.emit('socket:error', { message: 'Not authorized to join this project room' });
          return;
        }
        socket.join(`project:${projectId}`);
      } catch {
        socket.emit('socket:error', { message: 'Failed to join project room' });
      }
    });

    socket.on('project:leave', (projectId) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

module.exports = { initSocket, getIO };
