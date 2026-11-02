import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../utils/api';

export const useAnalyticsData = (selectedBatch, selectedProgram) => {
  const [data, setData] = useState({
    registry: [],
    totals: { registry: 0, employed: 0, tesda: 0 },
    stats: { registry: [], employment: [], tesda: [], graduation: [] },
    mcpii: {
      score: 0.0,
      classification: 'N/A',
      E_p: 0, A_p: 0, U_p: 0, T_p: 0,
      prescriptive_actions: []
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      
      const params = {};
      if (selectedBatch && selectedBatch !== 'All Batches (Global)') params.batch = selectedBatch;
      if (selectedProgram && selectedProgram !== 'All Programs') params.program = selectedProgram;

      const [registryRes, analyticsRes, mcpiiRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/admin/registry`, { headers, params }),
        axios.get(`${API_BASE_URL}/api/admin/analytics`, { headers, params }),
        axios.get(`${API_BASE_URL}/api/admin/analytics/program-explainability`, { headers, params })
      ]);

      const regData = registryRes.data;
      const analytics = analyticsRes.data;
      
      setData({
        registry: regData,
        totals: {
          registry: regData.length,
          employed: regData.filter(r => r.employmentStatus === 'Employed').length,
          tesda: regData.filter(r => r.tesdaCertification && r.tesdaCertification !== 'N/A').length
        },
        stats: {
          registry: analytics.registryData || [],
          employment: analytics.employmentData || [],
          tesda: analytics.tesdaData || [],
          graduation: analytics.graduationData || []
        },
        mcpii: mcpiiRes.data || {}
      });
    } catch (err) {
      console.error(err);
      setError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [selectedBatch, selectedProgram]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
};
