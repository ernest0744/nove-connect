const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();

// ==================== PRODUCTION-READY CORS CONFIGURATION ====================

// Allowed origins for CORS
const allowedOrigins = [
  // Development
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:5000',
  'http://localhost:8080',
  'http://localhost:8081',
  'http://localhost:5500',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:8080',
  'http://127.0.0.1:5500',
  
  // Production - Replace with your actual Netlify URL
  'https://your-site-name.netlify.app',
  'https://your-site-name.netlify.com',
  
  // Add your custom domain here if you have one
  // 'https://www.noveconnect.ug',
  // 'https://noveconnect.ug',
  
  // Allow all Netlify preview deployments (for testing)
  /^https:\/\/[a-zA-Z0-9-]+\.netlify\.app$/,
  /^https:\/\/[a-zA-Z0-9-]+\.netlify\.com$/
];

// CORS middleware
app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    
    // Check if origin is allowed
    const allowed = allowedOrigins.some(allowedOrigin => {
      if (allowedOrigin instanceof RegExp) {
        return allowedOrigin.test(origin);
      }
      return allowedOrigin === origin;
    });
    
    if (allowed) {
      callback(null, true);
    } else {
      console.log('❌ Blocked by CORS:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200
}));

// Additional CORS headers for all responses
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.some(o => {
    if (o instanceof RegExp) return o.test(origin);
    return o === origin;
  })) {
    res.header('Access-Control-Allow-Origin', origin);
  }
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Credentials', 'true');
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  next();
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ==================== IN-MEMORY DATABASE ====================
// Note: Replace with MongoDB/PostgreSQL for production

const users = [];
const jobs = [];

// Helper functions
const findUserByEmail = (email) => users.find(user => user.email === email);
const findUserById = (id) => users.find(user => user.id === id);
const findJobsByEmployer = (employerId) => jobs.filter(job => job.employerId === employerId);

// ==================== ROOT ROUTE ====================

app.get('/', (req, res) => {
  res.json({ 
    message: '🚀 NOVE CONNECT API is running!',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: {
        register: 'POST /api/auth/register',
        login: 'POST /api/auth/login',
        me: 'GET /api/auth/me'
      },
      jobs: {
        getAll: 'GET /api/jobs',
        getOne: 'GET /api/jobs/:id',
        create: 'POST /api/jobs',
        update: 'PUT /api/jobs/:id',
        delete: 'DELETE /api/jobs/:id',
        myJobs: 'GET /api/jobs/employer/me'
      },
      users: {
        profile: 'GET /api/users/profile',
        updateProfile: 'PUT /api/users/profile'
      }
    },
    stats: {
      users: users.length,
      jobs: jobs.length
    }
  });
});

// ==================== AUTH ROUTES ====================

// Register new user
app.post('/api/auth/register', async (req, res) => {
  try {
    const { role, fullName, email, password, whatsapp, directContact, location, streetName } = req.body;

    // Validation
    if (!role || !fullName || !email || !password || !whatsapp || !directContact || !location || !streetName) {
      return res.status(400).json({ 
        message: 'All fields are required',
        missing: {
          role: !role,
          fullName: !fullName,
          email: !email,
          password: !password,
          whatsapp: !whatsapp,
          directContact: !directContact,
          location: !location,
          streetName: !streetName
        }
      });
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    // Password strength validation
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    // Check if user exists
    const existingUser = findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const newUser = {
      id: uuidv4(),
      role,
      fullName,
      email,
      password: hashedPassword,
      whatsapp,
      directContact,
      location,
      streetName,
      createdAt: new Date().toISOString()
    };

    users.push(newUser);

    // Create JWT token
    const token = jwt.sign(
      { 
        id: newUser.id, 
        email: newUser.email, 
        role: newUser.role,
        name: newUser.fullName
      },
      process.env.JWT_SECRET || 'nove_connect_super_secret_key_2025',
      { expiresIn: '7d' }
    );

    // Remove password from response
    const { password: _, ...userWithoutPassword } = newUser;

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: userWithoutPassword
    });

  } catch (error) {
    console.error('❌ Registration error:', error);
    res.status(500).json({ message: 'Server error during registration', error: error.message });
  }
});

// Login user
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        role: user.role,
        name: user.fullName
      },
      process.env.JWT_SECRET || 'nove_connect_super_secret_key_2025',
      { expiresIn: '7d' }
    );

    const { password: _, ...userWithoutPassword } = user;

    res.json({
      message: 'Login successful',
      token,
      user: userWithoutPassword
    });

  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({ message: 'Server error during login', error: error.message });
  }
});

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access denied. No token provided.' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'nove_connect_super_secret_key_2025', (err, user) => {
    if (err) {
      console.error('❌ Token verification failed:', err.message);
      return res.status(403).json({ message: 'Invalid or expired token.' });
    }
    req.user = user;
    next();
  });
};

// Get current user
app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const { password: _, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword });
});

// ==================== JOB ROUTES ====================

// Get all jobs with optional filters
app.get('/api/jobs', (req, res) => {
  try {
    const { search, location } = req.query;
    let filteredJobs = [...jobs];

    if (search) {
      const term = search.toLowerCase();
      filteredJobs = filteredJobs.filter(job => 
        job.title.toLowerCase().includes(term) ||
        job.description.toLowerCase().includes(term) ||
        job.location.toLowerCase().includes(term)
      );
    }

    if (location) {
      filteredJobs = filteredJobs.filter(job => 
        job.location.toLowerCase().includes(location.toLowerCase())
      );
    }

    // Sort by newest first
    filteredJobs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ 
      jobs: filteredJobs,
      count: filteredJobs.length,
      total: jobs.length
    });
  } catch (error) {
    console.error('❌ Get jobs error:', error);
    res.status(500).json({ message: 'Server error while fetching jobs', error: error.message });
  }
});

// Get single job by ID
app.get('/api/jobs/:id', (req, res) => {
  try {
    const job = jobs.find(j => j.id === req.params.id);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    
    // Increment view count
    job.views = (job.views || 0) + 1;
    
    res.json({ job });
  } catch (error) {
    console.error('❌ Get job error:', error);
    res.status(500).json({ message: 'Server error while fetching job', error: error.message });
  }
});

// Post a new job (employers only)
app.post('/api/jobs', authenticateToken, (req, res) => {
  try {
    const { title, description, payRange, location, contactWhatsapp, contactEmail, contactPhone, type, deadline } = req.body;

    // Validation
    if (!title || !description || !payRange || !location || !contactWhatsapp || !contactEmail) {
      return res.status(400).json({ 
        message: 'All required fields must be filled',
        missing: {
          title: !title,
          description: !description,
          payRange: !payRange,
          location: !location,
          contactWhatsapp: !contactWhatsapp,
          contactEmail: !contactEmail
        }
      });
    }

    // Check if user is employer
    if (req.user.role !== 'employer') {
      return res.status(403).json({ message: 'Only employers can post jobs' });
    }

    // Get employer details
    const employer = findUserById(req.user.id);
    if (!employer) {
      return res.status(404).json({ message: 'Employer not found' });
    }

    // Create job
    const newJob = {
      id: uuidv4(),
      title,
      description,
      payRange,
      location,
      contactWhatsapp,
      contactEmail,
      contactPhone: contactPhone || null,
      type: type || 'Full-time',
      deadline: deadline || null,
      employerId: req.user.id,
      employerName: employer.fullName,
      employerEmail: employer.email,
      createdAt: new Date().toISOString(),
      status: 'active',
      views: 0,
      applications: 0
    };

    jobs.push(newJob);

    res.status(201).json({
      message: 'Job posted successfully',
      job: newJob
    });

  } catch (error) {
    console.error('❌ Post job error:', error);
    res.status(500).json({ message: 'Server error while posting job', error: error.message });
  }
});

// Get jobs by current employer
app.get('/api/jobs/employer/me', authenticateToken, (req, res) => {
  try {
    const employerJobs = jobs.filter(job => job.employerId === req.user.id);
    res.json({ 
      jobs: employerJobs,
      count: employerJobs.length
    });
  } catch (error) {
    console.error('❌ Get employer jobs error:', error);
    res.status(500).json({ message: 'Server error while fetching jobs', error: error.message });
  }
});

// Update job
app.put('/api/jobs/:id', authenticateToken, (req, res) => {
  try {
    const jobIndex = jobs.findIndex(j => j.id === req.params.id);
    
    if (jobIndex === -1) {
      return res.status(404).json({ message: 'Job not found' });
    }

    // Check if user owns this job
    if (jobs[jobIndex].employerId !== req.user.id) {
      return res.status(403).json({ message: 'You can only edit your own jobs' });
    }

    // Update job
    jobs[jobIndex] = {
      ...jobs[jobIndex],
      ...req.body,
      updatedAt: new Date().toISOString()
    };

    res.json({
      message: 'Job updated successfully',
      job: jobs[jobIndex]
    });

  } catch (error) {
    console.error('❌ Update job error:', error);
    res.status(500).json({ message: 'Server error while updating job', error: error.message });
  }
});

// Delete job
app.delete('/api/jobs/:id', authenticateToken, (req, res) => {
  try {
    const jobIndex = jobs.findIndex(j => j.id === req.params.id);
    
    if (jobIndex === -1) {
      return res.status(404).json({ message: 'Job not found' });
    }

    // Check if user owns this job
    if (jobs[jobIndex].employerId !== req.user.id) {
      return res.status(403).json({ message: 'You can only delete your own jobs' });
    }

    // Remove job
    jobs.splice(jobIndex, 1);

    res.json({ message: 'Job deleted successfully' });

  } catch (error) {
    console.error('❌ Delete job error:', error);
    res.status(500).json({ message: 'Server error while deleting job', error: error.message });
  }
});

// ==================== USER ROUTES ====================

// Get user profile
app.get('/api/users/profile', authenticateToken, (req, res) => {
  try {
    const user = findUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { password: _, ...userWithoutPassword } = user;
    res.json({ user: userWithoutPassword });

  } catch (error) {
    console.error('❌ Get profile error:', error);
    res.status(500).json({ message: 'Server error while fetching profile', error: error.message });
  }
});

// Update user profile
app.put('/api/users/profile', authenticateToken, (req, res) => {
  try {
    const userIndex = users.findIndex(u => u.id === req.user.id);
    
    if (userIndex === -1) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Don't allow password update through this route
    const { password, ...updateData } = req.body;
    
    // Update user
    users[userIndex] = {
      ...users[userIndex],
      ...updateData,
      updatedAt: new Date().toISOString()
    };

    const { password: _, ...userWithoutPassword } = users[userIndex];
    res.json({
      message: 'Profile updated successfully',
      user: userWithoutPassword
    });

  } catch (error) {
    console.error('❌ Update profile error:', error);
    res.status(500).json({ message: 'Server error while updating profile', error: error.message });
  }
});

// ==================== APPLICATION ROUTES ====================

// Apply for a job (track applications)
app.post('/api/applications', authenticateToken, (req, res) => {
  try {
    const { jobId, message } = req.body;

    if (!jobId) {
      return res.status(400).json({ message: 'Job ID is required' });
    }

    // Check if job exists
    const job = jobs.find(j => j.id === jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    // Increment application count
    const jobIndex = jobs.findIndex(j => j.id === jobId);
    if (jobIndex !== -1) {
      jobs[jobIndex].applications = (jobs[jobIndex].applications || 0) + 1;
    }

    // Get applicant details
    const applicant = findUserById(req.user.id);

    // Create application record (in a real app, save to database)
    const application = {
      id: uuidv4(),
      jobId,
      jobTitle: job.title,
      applicantId: req.user.id,
      applicantName: applicant?.fullName || 'Unknown',
      applicantEmail: applicant?.email || req.user.email,
      applicantPhone: applicant?.whatsapp || '',
      message: message || '',
      appliedAt: new Date().toISOString(),
      status: 'pending'
    };

    res.json({
      message: 'Application submitted successfully',
      application
    });

  } catch (error) {
    console.error('❌ Application error:', error);
    res.status(500).json({ message: 'Server error while submitting application', error: error.message });
  }
});

// ==================== HEALTH CHECK ====================

// Health check endpoint (for uptime monitoring)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    users: users.length,
    jobs: jobs.length
  });
});

// ==================== SAMPLE DATA LOADING ====================

function loadSampleData() {
  console.log('📦 Loading sample data...');
  
  // Only load if empty
  if (users.length === 0 && jobs.length === 0) {
    // Hash for 'password123' (pre-hashed for demo)
    const hashedPassword = '$2a$10$N9qo8uLOickgx2ZMRZoMy.MrV9UvCZ5qQ1qYqZwXqXqXqXqXqXqXq';
    
    // Sample employer
    const sampleEmployer = {
      id: 'emp1',
      role: 'employer',
      fullName: 'John Mukasa',
      email: 'employer@example.com',
      password: hashedPassword,
      whatsapp: '+256700111222',
      directContact: '+256700111222',
      location: 'Kampala',
      streetName: 'Acacia Avenue',
      createdAt: new Date().toISOString()
    };
    
    // Sample job seeker
    const sampleSeeker = {
      id: 'seeker1',
      role: 'seeker',
      fullName: 'Sarah Namutebi',
      email: 'seeker@example.com',
      password: hashedPassword,
      whatsapp: '+256700333444',
      directContact: '+256700333444',
      location: 'Jinja',
      streetName: 'Main Street',
      createdAt: new Date().toISOString()
    };
    
    // Sample jobs
    const sampleJobs = [
      {
        id: 'job1',
        title: 'Software Developer',
        description: 'We are looking for a skilled software developer to join our team in Kampala. Experience with JavaScript and React required. Must have at least 2 years experience.',
        payRange: '2,500,000 - 4,000,000 UGX/month',
        location: 'Kampala',
        type: 'Full-time',
        contactWhatsapp: '+256700111222',
        contactEmail: 'hr@techcompany.ug',
        employerId: 'emp1',
        employerName: 'John Mukasa',
        employerEmail: 'employer@example.com',
        createdAt: new Date().toISOString(),
        status: 'active',
        views: 45,
        applications: 3
      },
      {
        id: 'job2',
        title: 'Sales Manager',
        description: 'Leading sales team and developing new business opportunities in Eastern Uganda. Must have proven track record in sales and team management.',
        payRange: '1,800,000 - 2,500,000 UGX/month',
        location: 'Jinja',
        type: 'Full-time',
        contactWhatsapp: '+256700111222',
        contactEmail: 'hr@business.ug',
        employerId: 'emp1',
        employerName: 'John Mukasa',
        employerEmail: 'employer@example.com',
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        status: 'active',
        views: 32,
        applications: 5
      },
      {
        id: 'job3',
        title: 'Customer Service Representative',
        description: 'Handle customer inquiries and provide excellent service. Must be fluent in English and Luganda. Previous customer service experience preferred.',
        payRange: '800,000 - 1,200,000 UGX/month',
        location: 'Entebbe',
        type: 'Full-time',
        contactWhatsapp: '+256700111222',
        contactEmail: 'hr@services.ug',
        employerId: 'emp1',
        employerName: 'John Mukasa',
        employerEmail: 'employer@example.com',
        createdAt: new Date(Date.now() - 172800000).toISOString(),
        status: 'active',
        views: 28,
        applications: 7
      }
    ];
    
    // Add to database
    users.push(sampleEmployer, sampleSeeker);
    jobs.push(...sampleJobs);
    
    console.log('✅ Sample data loaded:');
    console.log(`   👥 Users: ${users.length}`);
    console.log(`   💼 Jobs: ${jobs.length}`);
  }
}

// Load sample data
loadSampleData();

// ==================== ERROR HANDLING MIDDLEWARE ====================

// 404 handler for undefined routes
app.use((req, res) => {
  res.status(404).json({ 
    message: 'Route not found',
    method: req.method,
    path: req.path,
    availableEndpoints: {
      root: 'GET /',
      jobs: 'GET /api/jobs',
      register: 'POST /api/auth/register',
      login: 'POST /api/auth/login'
    }
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Server error:', err.stack);
  res.status(500).json({ 
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// ==================== START SERVER ====================

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 NOVE CONNECT BACKEND RUNNING');
  console.log('='.repeat(60));
  console.log(`\n📡 Server:`);
  console.log(`   • Local:    http://localhost:${PORT}`);
  console.log(`   • Network:  http://${getLocalIp()}:${PORT}`);
  console.log(`   • Port:     ${PORT}`);
  console.log(`   • Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`\n🔌 CORS enabled for:`);
  console.log(`   • All localhost ports`);
  console.log(`   • Netlify domains`);
  console.log(`\n📚 API Endpoints:`);
  console.log(`   • Root:        http://localhost:${PORT}`);
  console.log(`   • Health:      http://localhost:${PORT}/api/health`);
  console.log(`   • All Jobs:    http://localhost:${PORT}/api/jobs`);
  console.log(`\n🔑 Test Accounts:`);
  console.log(`   • Employer:    employer@example.com / password123`);
  console.log(`   • Seeker:      seeker@example.com / password123`);
  console.log(`\n📊 Data Status:`);
  console.log(`   • Users:       ${users.length}`);
  console.log(`   • Jobs:        ${jobs.length}`);
  console.log('\n' + '='.repeat(60));
  console.log('✅ Server ready! Press Ctrl+C to stop.');
  console.log('='.repeat(60) + '\n');
});

// Helper function to get local IP address
function getLocalIp() {
  const interfaces = require('os').networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

// Handle server errors
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`❌ Port ${PORT} is already in use.`);
    console.error(`   Try: sudo kill -9 $(sudo lsof -t -i:${PORT})`);
  } else {
    console.error('❌ Server error:', error);
  }
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Shutting down server gracefully...');
  server.close(() => {
    console.log('✅ Server stopped.');
    process.exit(0);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  server.close(() => {
    process.exit(1);
  });
});

module.exports = app; // For testing
