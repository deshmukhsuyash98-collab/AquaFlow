import React, { useState, useEffect } from 'react';
import api from '../api';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function BackendStatusBanner() {
  const [isOffline, setIsOffline] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const checkHealth = async () => {
    try {
      const res = await api.get('/health', { timeout: 5000, skipCache: true });
      if (res && res.status === 200) {
        setIsOffline(false);
        return true;
      }
      setIsOffline(true);
      return false;
    } catch {
      setIsOffline(true);
      return false;
    }
  };

  useEffect(() => {
    checkHealth();

    const resInterceptor = api.interceptors.response.use(
      (response) => {
        setIsOffline(false);
        return response;
      },
      (error) => {
        if (
          !error.response ||
          [502, 503, 504].includes(error.response?.status) ||
          error.code === 'ECONNABORTED' ||
          error.message?.includes('Network Error')
        ) {
          setIsOffline(true);
        }
        return Promise.reject(error);
      }
    );

    return () => {
      api.interceptors.response.eject(resInterceptor);
    };
  }, []);

  // Poll every 4 seconds while backend is offline and auto-hide once it responds
  useEffect(() => {
    if (!isOffline) return;
    const poll = setInterval(() => {
      checkHealth();
    }, 4000);
    return () => clearInterval(poll);
  }, [isOffline]);

  const handleRetry = async () => {
    setIsRetrying(true);
    await checkHealth();
    setIsRetrying(false);
  };

  if (!isOffline) return null;

  return (
    <div
      role="alert"
      className="w-full bg-red-600 text-white text-xs sm:text-sm font-medium py-2.5 px-4 shadow-lg border-b border-red-700 flex flex-wrap items-center justify-between gap-3 relative z-[9999]"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0" />
        <span>
          <strong>Backend Server Offline:</strong> Unable to reach the backend API. Retrying automatically until it comes back online...
        </span>
      </div>

      <button
        type="button"
        onClick={handleRetry}
        disabled={isRetrying}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/30 transition cursor-pointer disabled:opacity-60"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
        <span>{isRetrying ? 'Checking...' : 'Retry Now'}</span>
      </button>
    </div>
  );
}
