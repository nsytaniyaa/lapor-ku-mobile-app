import { useState, useEffect, useCallback, useRef } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { api } from '../config/api';
import {
  cacheReports,
  getCachedReports,
  getPendingReports,
  deletePendingReport,
  getPendingCount,
} from './database';

export const useSync = () => {
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const onSyncSuccess = useRef<(() => void) | null>(null);

  const refreshPendingCount = useCallback(async () => {
    const count = await getPendingCount();
    setPendingCount(count);
  }, []);

  const syncPendingReports = useCallback(async (): Promise<number> => {
    if (isSyncing) return 0;
    const pending = await getPendingReports();
    if (pending.length === 0) return 0;

    setIsSyncing(true);
    let successCount = 0;

    for (const report of pending) {
      try {
        await api.post('/api/reports', {
          title: report.title,
          description: report.description,
          photo_uri: report.photo_uri,
          latitude: report.latitude,
          longitude: report.longitude,
        });
        await deletePendingReport(report.local_id);
        successCount++;
      } catch {
        // biarkan di antrian, retry nanti
      }
    }

    setIsSyncing(false);
    await refreshPendingCount();
    return successCount;
  }, [isSyncing, refreshPendingCount]);

  // Auto-sync saat koneksi kembali online
  useEffect(() => {
    if (!isOnline) return;
    (async () => {
      const synced = await syncPendingReports();
      if (synced > 0 && onSyncSuccess.current) {
        onSyncSuccess.current();
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // Monitor koneksi
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const online = state.isConnected === true && state.isInternetReachable !== false;
      setIsOnline(online);
    });
    refreshPendingCount();
    return () => unsubscribe();
  }, [refreshPendingCount]);

  const fetchReports = useCallback(async (): Promise<{
    data: any[];
    fromCache: boolean;
}> => {
    if (isOnline) {
      try {
        const res = await api.get('/api/reports');
        const reports = res.data.data;
        await cacheReports(reports);
        return { data: reports, fromCache: false };
      } catch (err) {
        console.error('fetchReports error:', err);
        const cached = await getCachedReports();
        return { data: cached, fromCache: true };
      }
    } else {
      const cached = await getCachedReports();
      return { data: cached, fromCache: true };
    }
  }, [isOnline]);

  const setOnSyncSuccess = useCallback((cb: () => void) => {
    onSyncSuccess.current = cb;
  }, []);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    fetchReports,
    syncPendingReports,
    refreshPendingCount,
    setOnSyncSuccess,
  };
};
