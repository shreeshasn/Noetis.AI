import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Landing from './pages/Landing';
import OverviewPage from './pages/OverviewPage';
import GraphPage from './pages/GraphPage';
import TimelinePage from './pages/TimelinePage';
import SimulationPage from './pages/SimulationPage';
import ExplanationPage from './pages/ExplanationPage';
import StatisticsPage from './pages/StatisticsPage';
import { getStudents, getDemo, uploadData } from './utils/api';

export default function App() {
  const [view, setView] = useState('landing');
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadStudents = useCallback(async () => {
    try { const d = await getStudents(); setStudents(d.students||[]); return d.students||[]; }
    catch { return []; }
  }, []);

  const handleEnter = async () => {
    setLoading(true);
    const list = await loadStudents();
    if (list.length > 0) setStudentId(list[0].student_id);
    setView('app'); setLoading(false);
  };

  const handleDemoLoad = async () => {
    setLoading(true);
    try {
      const d = await getDemo();
      if (d.student_id) { setStudentId(d.student_id); setAnalysis(d); }
      await loadStudents();
    } catch {}
    setLoading(false);
  };

  const handleUpload = async (fd) => {
    const res = await uploadData(fd);
    await loadStudents();
    return res;
  };

  if (view === 'landing') return <Landing onEnter={handleEnter} loading={loading}/>;

  const pageProps = { studentId, analysis, setAnalysis };
  const sidebarW = 240;

  return (
    <BrowserRouter>
      <Navbar
        studentId={studentId}
        students={students}
        onSelectStudent={(id)=>{ setStudentId(id); setAnalysis(null); }}
        onDemoLoad={handleDemoLoad}
        onUpload={handleUpload}
      />
      {/* Content area — offset for fixed nav + sidebar */}
      <div style={{
        position:'fixed',
        top:'var(--nav-h)', left:'var(--sidebar-w)', right:0, bottom:0,
        overflow:'auto', transition:'left .2s',
      }}>
        <Routes>
          <Route path="/" element={<Navigate to="/overview" replace/>}/>
          <Route path="/overview"    element={<OverviewPage    {...pageProps}/>}/>
          <Route path="/graph"       element={<GraphPage       {...pageProps}/>}/>
          <Route path="/timeline"    element={<TimelinePage    {...pageProps}/>}/>
          <Route path="/simulation"  element={<SimulationPage  {...pageProps}/>}/>
          <Route path="/explanation" element={<ExplanationPage {...pageProps}/>}/>
          <Route path="/statistics"  element={<StatisticsPage  {...pageProps}/>}/>
          <Route path="*"            element={<Navigate to="/overview" replace/>}/>
        </Routes>
      </div>
    </BrowserRouter>
  );
}
