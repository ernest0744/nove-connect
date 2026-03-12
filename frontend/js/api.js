// frontend/js/api.js - Handles all backend API calls

const API_BASE_URL = 'https://nove-connect-api.onrender.com/api';

// Store token in localStorage
const setToken = (token) => {
  if (token) {
    localStorage.setItem('token', token);
    console.log('Token stored successfully');
  }
};

const getToken = () => {
  const token = localStorage.getItem('token');
  return token;
};

const removeToken = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  console.log('Token removed');
};

// Generic fetch with auth header
async function fetchWithAuth(endpoint, options = {}) {
  const token = getToken();
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` })
  };

  try {
    console.log(`Making ${options.method || 'GET'} request to: ${API_BASE_URL}${endpoint}`);
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers
      }
    });

    const data = await response.json();
    console.log('Response status:', response.status);
    console.log('Response data:', data);

    if (!response.ok) {
      throw new Error(data.message || `Request failed with status ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error('Fetch error:', error);
    throw error;
  }
}

// Auth APIs
export const authAPI = {
  // Register new user
  register: async (userData) => {
    try {
      console.log('Registering user:', userData.email);
      const data = await fetchWithAuth('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
      });
      if (data.token) {
        setToken(data.token);
        localStorage.setItem('userRole', data.user.role);
      }
      return data;
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  },

  // Login user
  login: async (email, password) => {
    try {
      console.log('Logging in user:', email);
      const data = await fetchWithAuth('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (data.token) {
        setToken(data.token);
        localStorage.setItem('userRole', data.user.role);
        localStorage.setItem('userName', data.user.fullName);
      }
      return data;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  },

  // Get current user
  getCurrentUser: async () => {
    try {
      return await fetchWithAuth('/auth/me');
    } catch (error) {
      console.error('Get current user error:', error);
      throw error;
    }
  },

  // Logout
  logout: () => {
    removeToken();
    window.location.href = 'login.html';
  }
};

// Jobs APIs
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
      console.error('Get all jobs error:', error);
      throw error;
    }
  },

  // Get single job
  getJob: async (jobId) => {
    try {
      return await fetchWithAuth(`/jobs/${jobId}`);
    } catch (error) {
      console.error('Get job error:', error);
      throw error;
    }
  },

  // Post new job (employer only)
  postJob: async (jobData) => {
    try {
      console.log('Posting new job:', jobData);
      const response = await fetchWithAuth('/jobs', {
        method: 'POST',
        body: JSON.stringify(jobData)
      });
      console.log('Job posted successfully:', response);
      return response;
    } catch (error) {
      console.error('Post job error:', error);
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
      console.error('Update job error:', error);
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
      console.error('Delete job error:', error);
      throw error;
    }
  },

  // Get employer's jobs
  getMyJobs: async () => {
    try {
      return await fetchWithAuth('/jobs/employer/me');
    } catch (error) {
      console.error('Get my jobs error:', error);
      throw error;
    }
  }
};

// User APIs
export const userAPI = {
  // Get user profile
  getProfile: async () => {
    try {
      console.log('Fetching user profile...');
      const response = await fetchWithAuth('/users/profile');
      console.log('Profile response:', response);
      return response;
    } catch (error) {
      console.error('Get profile error:', error);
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
      console.error('Update profile error:', error);
      throw error;
    }
  }
};

// Applications API
export const applicationsAPI = {
  // Apply for job
  applyForJob: async (jobId, message = '') => {
    try {
      return await fetchWithAuth('/applications', {
        method: 'POST',
        body: JSON.stringify({ jobId, message })
      });
    } catch (error) {
      console.error('Apply for job error:', error);
      throw error;
    }
  }
};

// Check if user is logged in
export const isAuthenticated = () => {
  const token = getToken();
  return !!token;
};

// Get user role from localStorage
export const getUserRole = () => {
  return localStorage.getItem('userRole');
};

// Get user name from localStorage
export const getUserName = () => {
  return localStorage.getItem('userName');
};

// Get user ID from token (decode JWT)
export const getUserId = () => {
  const token = getToken();
  if (!token) return null;
  
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.id;
  } catch (error) {
    console.error('Error decoding token:', error);
    return null;
  }
};
