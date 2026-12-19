import {Alerts} from "./pages/Insights";
import Insights,{Reset,Track} from "./pages/Insights";
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import Layout from './components/layout/Layout';

// Public pages
import Home from './pages/Home';
import About from './pages/About';
import HowItWorks from './pages/HowItWorks';
import AvailableFood from './pages/AvailableFood';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';

// Dashboard hub (role selector)
import DashboardsHub from './pages/dashboard/DashboardsHub';

// Role dashboards
import ProviderDashboard from './pages/dashboard/provider/ProviderDashboard';
import NgoDashboard from './pages/dashboard/ngo/NgoDashboard';
import VolunteerDashboard from './pages/dashboard/volunteer/VolunteerDashboard';
import AdminDashboard from './pages/dashboard/admin/AdminDashboard';

export default function App() {
  return (
    <BrowserRouter>
      {/* AuthProvider must be inside BrowserRouter so it can call useNavigate */}
      <AuthProvider>
        <Alerts/>
        <Routes>
          {/* ── Role Dashboards (protected, role-specific) ─────────────── */}
          <Route
            path="/dashboard/provider/*"
            element={
              <ProtectedRoute allowedRoles={['food_provider']}>
                <ProviderDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/ngo/*"
            element={
              <ProtectedRoute allowedRoles={['ngo']}>
                <NgoDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/volunteer/*"
            element={
              <ProtectedRoute allowedRoles={['volunteer']}>
                <VolunteerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/admin/*"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* ── Public Website Routes ───────────────────────────────────── */}
          <Route
            path="*"
            element={
              <Layout>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/how-it-works" element={<HowItWorks />} />
                  <Route path="/available-food" element={<AvailableFood />} />
                  <Route path="/insights" element={<Insights/>}/>
                  <Route path="/reset" element={<Reset/>}/>
                  <Route path="/track/:id/:signature" element={<Track/>}/>
                  <Route path="/dashboards" element={<DashboardsHub />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Layout>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
