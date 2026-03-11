// frontend/js/auth.js - Manages authentication state across pages

import { authAPI, isAuthenticated, getUserRole } from './api.js';

// Update UI based on auth state
export async function updateAuthUI() {
  const logoutBtn = document.getElementById('logoutBtn');
  const loginLink = document.getElementById('loginLink');
  const registerLink = document.getElementById('registerLink');
  const profileLink = document.getElementById('profileLink');
  const postJobLink = document.getElementById('postJobLink');

  if (isAuthenticated()) {
    // User is logged in
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    if (loginLink) loginLink.style.display = 'none';
    if (registerLink) registerLink.style.display = 'none';
    if (profileLink) profileLink.style.display = 'inline-block';
    
    // Show/hide post job link based on role
    if (postJobLink) {
      const role = getUserRole();
      postJobLink.style.display = role === 'employer' ? 'inline-block' : 'none';
    }

    // Load user info for profile
    try {
      const { user } = await authAPI.getCurrentUser();
      if (document.getElementById('userName')) {
        document.getElementById('userName').textContent = user.fullName;
      }
    } catch (error) {
      console.error('Failed to load user info:', error);
    }
  } else {
    // User is not logged in
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (loginLink) loginLink.style.display = 'inline-block';
    if (registerLink) registerLink.style.display = 'inline-block';
    if (profileLink) profileLink.style.display = 'none';
    if (postJobLink) postJobLink.style.display = 'none';
  }
}

// Handle logout
export async function handleLogout() {
  try {
    authAPI.logout();
    window.location.href = 'index.html';
  } catch (error) {
    console.error('Logout error:', error);
  }
}

// Check if page requires authentication
export function requireAuth(redirectTo = 'login.html') {
  if (!isAuthenticated()) {
    window.location.href = redirectTo;
    return false;
  }
  return true;
}

// Check if user has required role
export function requireRole(requiredRole, redirectTo = 'index.html') {
  const role = getUserRole();
  if (role !== requiredRole) {
    alert(`This page is only accessible to ${requiredRole}s.`);
    window.location.href = redirectTo;
    return false;
  }
  return true;
}

// Initialize auth on page load
document.addEventListener('DOMContentLoaded', () => {
  updateAuthUI();

  // Setup logout button
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleLogout);
  }

  // Setup active nav link
  const currentPage = window.location.pathname.split('/').pop();
  document.querySelectorAll('.nav-links a').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPage) {
      link.classList.add('active');
    }
  });
});
