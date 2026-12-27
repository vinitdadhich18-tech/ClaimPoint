import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { apiRequest } from '../../services/api';
import { Skeleton } from '../ui/Skeleton';

export function RequireAuth({ children }) {
  const location = useLocation();
  const [status, setStatus] = useState('checking'); // 'checking' | 'authed' | 'unauthed'

  useEffect(() => {
    let active = true;
    apiRequest('/auth/me')
      .then(() => {
        if (active) setStatus('authed');
      })
      .catch(() => {
        if (active) setStatus('unauthed');
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (status === 'checking') {
    return <Skeleton className="h-48 w-full" />;
  }

  if (status === 'unauthed') {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  return children;
}
