// frontend/js/api.js - Handles all backend API calls
// Production-ready version with environment detection

// ==================== CONFIGURATION ====================

// Dynamic API URL based on environment
const getApiBaseUrl = () => {
  const hostname = window.location.hostname;
  
  // Local development
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    console.log('🔧 Running in development mode (localhost)');
    return 'http://localhost:5000/api';
  }
  
  // Netlify preview deployments
  if (hostname.includes('netlify.app') || hostname.includes('netlify.com')) {
    console.log('🌐 Running on Netlify');
    // IMPORTANT: Replace with your actual Render backend URL after deployment
    return 'https://nove-connect-api.onrender.com/api';
  }
  
  // Custom domain or other environments
  console.log('🌍 Running in production mode');
  return 'https://nove-connect-api.onrender.com/api'; // Your Render URL
};

const API_BASE_URL = getApiBaseUrl();
console.log('📡 API Base URL:', API_BASE_URL);

// ==================== TOKEN MANAGEMENT ====================

// Store token in localStorage
const setToken = (token) => {
  if (token) {
    localStorage.setItem('token', token);
    console.log('✅ Token stored successfully');
  }
};

const getToken = () => {
  return localStorage.getItem('token');
};

const removeToken = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userId');
  console.log('🗑️ Token removed');
};

// ==================== FETCH WITH AUTH ====================

async function fetchWithAuth(endpoint, options = {}) {
  const token = getToken();
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` })
  };

  try {
    console.log(`📤 ${options.method || 'GET'} request to: ${API_BASE_URL}${endpoint}`);
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers
      },
      credentials: 'include',
      mode: 'cors'
    });

    // Handle empty response
    const text = await response.text();
    const data = text ? JSON.parse(text) : {};
    
    console.log(`📥 Response status:`, response.status);
    
    if (!response.ok) {
      // Handle authentication errors
      if (response.status === 401) {
        console.log('🔒 Unauthorized - redirecting to login');
        removeToken();
        window.location.href = '/login.html';
        throw new Error('Session expired. Please login again.');
      }
      
      throw new Error(data.message || `Request failed with status ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error('❌ Fetch error:', error);
    throw error;
  }
}

// ==================== AUTH APIS ====================

export const authAPI = {
  // Register new user
  register: async (userData) => {
    try {
      console.log('📝 Registering user:', userData.email);
      const data = await fetchWithAuth('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
      });
      
      if (data.token) {
        setToken(data.token);
        localStorage.setItem('userRole', data.user.role);
        localStorage.setItem('userName', data.user.fullName);
        localStorage.setItem('userId', data.user.id);
      }
      
      return data;
    } catch (error) {
      console.error('❌ Registration error:', error);
      throw error;
    }
  },

  // Login user
  login: async (email, password) => {
    try {
      console.log('🔑 Logging in user:', email);
      const data = await fetchWithAuth('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      
      if (data.token) {
        setToken(data.token);
        localStorage.setItem('userRole', data.user.role);
        localStorage.setItem('userName', data.user.fullName);
        localStorage.setItem('userId', data.user.id);
      }
      
      return data;
    } catch (error) {
      console.error('❌ Login error:', error);
      throw error;
    }
  },

  // Get current user
  getCurrentUser: async () => {
    try {
      return await fetchWithAuth('/auth/me');
    } catch (error) {
      console.error('❌ Get current user error:', error);
      throw error;
    }
  },

  // Logout
  logout: () => {
    removeToken();
    window.location.href = '/login.html';
  },

  // Check if user is authenticated
  isAuthenticated: () => {
    return !!getToken();
  }
};

// ==================== JOBS APIS ====================

export const jobsAPI = {
  // Get all jobs with optional filters
  getAllJobs: async (search = '', location = '') => {
    try {
      const queryParams = new URLSearchParams();
      if (search) queryParams.append('search', search);
      if (location) queryParams.append('location', location);
      
      const response = await fetchWithAuth(`/jobs?${queryParams.toString()}`);
      return response;
    } catch (error) {
      console.error('❌ Get all jobs error:', error);
      throw error;
    }
  },

  // Get single job
  getJob: async (jobId) => {
    try {
      return await fetchWithAuth(`/jobs/${jobId}`);
    } catch (error) {
      console.error('❌ Get job error:', error);
      throw error;
    }
  },

  // Post new job (employer only)
  postJob: async (jobData) => {
    try {
      console.log('📝 Posting new job:', jobData.title);
      const response = await fetchWithAuth('/jobs', {
        method: 'POST',
        body: JSON.stringify(jobData)
      });
      console.log('✅ Job posted successfully:', response);
      return response;
    } catch (error) {
      console.error('❌ Post job error:', error);
      throw error;
    }
  },

  // Update job
  updateJob: async (jobId, jobData) => {
    try {
      return await fetchWithAuth(`/jobs/${jobId}`, {
        method: 'PUT',
        body: JSON.stringify(jobData)
      });
    } catch (error) {
      console.error('❌ Update job error:', error);
      throw error;
    }
  },

  // Delete job
  deleteJob: async (jobId) => {
    try {
      return await fetchWithAuth(`/jobs/${jobId}`, {
        method: 'DELETE'
      });
    } catch (error) {
      console.error('❌ Delete job error:', error);
      throw error;
    }
  },

  // Get employer's jobs
  getMyJobs: async () => {
    try {
      return await fetchWithAuth('/jobs/employer/me');
    } catch (error) {
      console.error('❌ Get my jobs error:', error);
      throw error;
    }
  }
};

// ==================== USER APIS ====================

export const userAPI = {
  // Get user profile
  getProfile: async () => {
    try {
      console.log('👤 Fetching user profile...');
      const response = await fetchWithAuth('/users/profile');
      console.log('✅ Profile response:', response);
      return response;
    } catch (error) {
      console.error('❌ Get profile error:', error);
      throw error;
    }
  },

  // Update profile
  updateProfile: async (profileData) => {
    try {
      return await fetchWithAuth('/users/profile', {
        method: 'PUT',
        body: JSON.stringify(profileData)
      });
    } catch (error) {
      console.error('❌ Update profile error:', error);
      throw error;
    }
  }
};

// ==================== APPLICATIONS APIS ====================

export const applicationsAPI = {
  // Apply for job
  applyForJob: async (jobId, message = '') => {
    try {
      return await fetchWithAuth('/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId, message })
      });
    } catch (error) {
      console.error('❌ Apply for job error:', error);
      throw error;
    }
  }
};

// ==================== HELPER FUNCTIONS ====================

// Check if user is logged in
export const isAuthenticated = () => {
  return !!getToken();
};

// Get user role from localStorage
export const getUserRole = () => {
  return localStorage.getItem('userRole');
};

// Get user name from localStorage
export const getUserName = () => {
  return localStorage.getItem('userName');
};

// Get user ID from localStorage
export const getUserId = () => {
  return localStorage.getItem('userId');
};

// Format phone number for WhatsApp
export const formatPhoneNumber = (phone) => {
  if (!phone) return '';
  // Remove all non-numeric characters
  const cleaned = phone.replace(/\D/g, '');
  
  // Check if it's a Ugandan number
  if (cleaned.startsWith('256')) {
    return cleaned;
  } else if (cleaned.startsWith('0')) {
    return '256' + cleaned.substring(1);
  } else {
    return '256' + cleaned;
  }
};

// Generate WhatsApp link
export const generateWhatsAppLink = (phone, message) => {
  const formattedPhone = formatPhoneNumber(phone);
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${formattedPhone}?text=${encodedMessage}`;
};

// Show alert message
export const showAlert = (message, type = 'success') => {
  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type}`;
  alertDiv.innerHTML = `
    <i class="fas ${type === 'success' ? 'fa-check-circle' : 
                     type === 'error' ? 'fa-exclamation-circle' :
                     type === 'warning' ? 'fa-exclamation-triangle' :
                     'fa-info-circle'}"></i>
    <span>${message}</span>
  `;
  
  const container = document.querySelector('.main-content') || document.body;
  container.insertBefore(alertDiv, container.firstChild);
  
  setTimeout(() => {
    alertDiv.remove();
  }, 5000);
};
