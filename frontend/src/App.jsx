import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Sidebar from './components/common/Sidebar.jsx';
import Navbar from './components/common/Navbar.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Sales from './pages/Sales.jsx';
import Inventory from './pages/Inventory.jsx';
import Alerts from './pages/Alerts.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';

const ROUTE_TITLES = {
  '/': 'Dashboard',
  '/products': 'Products',
  '/sales': 'Sales',
  '/inventory': 'Inventory',
  '/alerts': 'Low-Stock Alerts',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings',
};

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const urlSearch =
    location.pathname === '/products'
      ? new URLSearchParams(location.search).get('search') || ''
      : '';
  const [searchQuery, setSearchQuery] = useState(urlSearch);

  useEffect(() => {
    if (location.pathname === '/products') {
      setSearchQuery(urlSearch);
    }
  }, [location.pathname, urlSearch]);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Dashboard';

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    if (value === '' && location.pathname === '/products' && urlSearch) {
      navigate('/products', { replace: true });
    }
  };

  const handleSearchSubmit = (value) => {
    const trimmed = value.trim();
    if (trimmed) {
      navigate(`/products?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  const handleSearchClear = () => {
    setSearchQuery('');
    if (location.pathname === '/products' && urlSearch) {
      navigate('/products', { replace: true });
    }
  };

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="app-main-wrapper">
        <Navbar
          pageTitle={pageTitle}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          onSearchSubmit={handleSearchSubmit}
          onSearchClear={handleSearchClear}
          onNotificationsClick={() => navigate('/alerts')}
          isAlertsActive={location.pathname === '/alerts'}
          onMenuToggle={() => setSidebarOpen((prev) => !prev)}
        />

        <main className="app-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/products" element={<Products />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
