// Simple in-memory database (for demonstration)
// In production, use MongoDB, PostgreSQL, etc.

const users = [];
const jobs = [];
const sessions = [];

// Helper functions
const findUserByEmail = (email) => users.find(user => user.email === email);
const findUserById = (id) => users.find(user => user.id === id);
const findJobsByEmployer = (employerId) => jobs.filter(job => job.employerId === employerId);

module.exports = {
  users,
  jobs,
  sessions,
  findUserByEmail,
  findUserById,
  findJobsByEmployer
};
