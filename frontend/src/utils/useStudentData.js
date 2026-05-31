import { useState, useEffect, useCallback } from 'react';
import { getStudentAnalysis } from './api';

export default function useStudentData(studentId, analysis, setAnalysis) {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const load = useCallback(async () => {
    if (!studentId) return;
    setLoading(true); setError(null);
    try { const d = await getStudentAnalysis(studentId); setAnalysis(d); }
    catch  { setError('Failed to load. Is the backend running on port 8000?'); }
    finally { setLoading(false); }
  }, [studentId, setAnalysis]);

  useEffect(() => { if (!analysis) load(); }, [studentId]); // eslint-disable-line

  return { loading, error, reload: load };
}
