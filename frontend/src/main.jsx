import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import './index.css';
import './styles/topnav.css';
import './styles/system-search.css';
import './styles/workspace-tabs.css';
import './styles/settings.css';
import './styles/purchases.css';
import './styles/sac.css';
import './styles/pcp.css';
import './styles/pcp-oficina.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);
