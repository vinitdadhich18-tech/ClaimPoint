import { useEffect, useState } from 'react';
import { API_BASE_URL, checkBackendHealth } from './services/api';

function App() {
  const [health, setHealth] = useState({ status: 'checking', message: '' });

  useEffect(() => {
    let active = true;

    checkBackendHealth()
      .then((data) => {
        if (active) {
          setHealth({ status: 'connected', message: data.status || 'ok' });
        }
      })
      .catch((err) => {
        if (active) {
          setHealth({ status: 'error', message: err.message });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="app-shell">
      <h1>ClaimPoint</h1>
      <p>Campus Lost &amp; Found Platform — Project Foundation</p>
      <p>
        API Base URL: <code>{API_BASE_URL}</code>
      </p>
      <p>
        Backend Status: <strong>{health.status}</strong>
        {health.message ? ` (${health.message})` : ''}
      </p>
    </main>
  );
}

export default App;
