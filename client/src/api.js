import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('clinic:session-expired'));
    }
    return Promise.reject(error);
  }
);

export const ClinicAPI = {
  login: (identifier, password) => api.post('/auth/login', { identifier, password }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  getCatalog: () => api.get('/catalog').then((r) => r.data),
  searchPatients: (q = '') => api.get('/patients', { params: { q } }).then((r) => r.data),
  checkPhone: (phone) => api.get('/patients/check-phone/' + encodeURIComponent(phone)).then((r) => r.data),
  getPatient: (id) => api.get('/patients/' + id).then((r) => r.data),
  createPatient: (payload) => api.post('/patients', payload).then((r) => r.data),
  updatePatient: (id, payload) => api.put('/patients/' + id, payload).then((r) => r.data),
  getAppointments: (date) => api.get('/appointments', { params: { date } }).then((r) => r.data),
  bookAppointment: (payload) => api.post('/appointments', payload).then((r) => r.data),
  updateAppointmentStatus: (id, status) => api.patch('/appointments/' + id + '/status', { status }).then((r) => r.data),
  getQueue: (date) => api.get('/queue', { params: { date } }).then((r) => r.data),
  addWalkIn: (patientId, notes = '') => api.post('/queue/walk-in', { patientId, notes }).then((r) => r.data),
  updateQueueStatus: (id, status) => api.patch('/queue/' + id + '/status', { status }).then((r) => r.data),
  getVisits: (patientId) => api.get('/visits', { params: patientId ? { patientId } : {} }).then((r) => r.data),
  createVisit: (payload) => api.post('/visits', payload).then((r) => r.data),
  addStaffNote: (visitId, text) => api.post('/visits/' + visitId + '/staff-note', { text }).then((r) => r.data),
  editVisitOwner: (visitId, payload) => api.put('/visits/' + visitId, payload).then((r) => r.data),
  getInvoices: (patientId) => api.get('/billing/invoices', { params: patientId ? { patientId } : {} }).then((r) => r.data),
  createInvoice: (payload) => api.post('/billing/invoices', payload).then((r) => r.data),
  recordPayment: (payload) => api.post('/billing/payments', payload).then((r) => r.data),
  voidPaymentOwner: (paymentId, reason) => api.post('/billing/payments/' + paymentId + '/void', { reason }).then((r) => r.data),
  getRevenue: (start, end) => api.get('/owner/revenue', { params: { start, end } }).then((r) => r.data),
  getEmployees: () => api.get('/owner/employees').then((r) => r.data),
  createEmployee: (payload) => api.post('/owner/employees', payload).then((r) => r.data),
  toggleEmployeeStatus: (id, isActive) => api.patch('/owner/employees/' + id + '/status', { isActive }).then((r) => r.data),
  resetEmployeePassword: (id, newPassword) => api.post('/owner/employees/' + id + '/reset-password', { newPassword }).then((r) => r.data),
  getLogs: (category = 'ALL') => api.get('/owner/logs', { params: { category } }).then((r) => r.data),
  updateSettings: (payload) => api.put('/owner/settings', payload).then((r) => r.data)
};

export default api;
