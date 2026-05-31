import axios from 'axios';
// Always call backend directly — no proxy (avoids favicon ECONNREFUSED)
const BASE_URL = 'http://localhost:8000';
const api = axios.create({ baseURL: BASE_URL, timeout: 30000 });
export const getStudents = () => api.get('/students?limit=80').then(r => r.data);
export const getStudentAnalysis = (id) => api.get(`/student/${id}`).then(r => r.data);
export const getConceptGraph = () => api.get('/graph').then(r => r.data);
export const getDemo = () => api.get('/demo').then(r => r.data);
export const runSimulation = (studentId, modifications) =>
  api.post('/simulate', { student_id: studentId, modifications }).then(r => r.data);
export const askTutor = (studentId, conceptId, question) =>
  api.post('/tutor', { student_id: studentId, concept_id: conceptId, question }).then(r => r.data);
export const uploadData = (formData) =>
  api.post('/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
export default api;
