import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuthStore } from './store/auth.store';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage';
import { JobsListPage } from './pages/jobs/JobsListPage';
import { CreateJobPage } from './pages/jobs/CreateJobPage';
import { JobDetailPage } from './pages/jobs/JobDetailPage';
import { JobTimelinePage } from './pages/jobs/JobTimelinePage';
import { ClearingDashboard } from './pages/clearing/ClearingDashboard';
import { ClearingJobDetail } from './pages/clearing/ClearingJobDetail';
import { TransportDashboard } from './pages/transport/TransportDashboard';
import { AssignDriverPage } from './pages/transport/AssignDriverPage';
import { ReturnsDashboard } from './pages/returns/ReturnsDashboard';
import { ReturnDetailPage } from './pages/returns/ReturnDetailPage';
import { FinanceDashboard } from './pages/finance/FinanceDashboard';
import { InvoiceDetailPage } from './pages/finance/InvoiceDetailPage';
import { ReportsPage } from './pages/finance/ReportsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';

// Placeholder components
const Dashboard = () => <h1 className="text-2xl font-bold">Dashboard</h1>;
const Unauthorized = () => <div className="p-8 text-center text-red-600 font-bold">Unauthorized Access</div>;
const NotFound = () => <div className="p-8 text-center font-bold">404 - Not Found</div>;

const queryClient = new QueryClient();

function App() {
  const init = useAuthStore((state) => state.init);

  useEffect(() => {
    init();
  }, [init]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="settings/password" element={<ChangePasswordPage />} />
            
            {/* Jobs Routes */}
            <Route path="jobs" element={<JobsListPage />} />
            <Route path="jobs/create" element={<ProtectedRoute allowedRoles={['ADMIN', 'CLEARING_STAFF']}><CreateJobPage /></ProtectedRoute>} />
            <Route path="jobs/:jobId" element={<JobDetailPage />} />
            <Route path="jobs/:jobId/timeline" element={<JobTimelinePage />} />

            {/* Admin Routes */}
            <Route path="admin/jobs" element={<ProtectedRoute allowedRoles={['ADMIN']}><JobsListPage /></ProtectedRoute>} />
            <Route path="admin/users" element={<ProtectedRoute allowedRoles={['ADMIN']}><div>Users Page</div></ProtectedRoute>} />
            <Route path="admin/audit" element={<ProtectedRoute allowedRoles={['ADMIN']}><AuditLogsPage /></ProtectedRoute>} />

            {/* Clearing Routes */}
            <Route path="clearing/jobs" element={<ProtectedRoute allowedRoles={['CLEARING_STAFF']}><ClearingDashboard /></ProtectedRoute>} />
            <Route path="clearing/jobs/:jobId" element={<ProtectedRoute allowedRoles={['CLEARING_STAFF']}><ClearingJobDetail /></ProtectedRoute>} />
            <Route path="clearing/documents" element={<ProtectedRoute allowedRoles={['CLEARING_STAFF']}><div>Documents Queue</div></ProtectedRoute>} />

            {/* Transport Routes */}
            <Route path="transport/jobs" element={<ProtectedRoute allowedRoles={['TRANSPORT_STAFF']}><TransportDashboard /></ProtectedRoute>} />
            <Route path="transport/jobs/:jobId/assign" element={<ProtectedRoute allowedRoles={['TRANSPORT_STAFF']}><AssignDriverPage /></ProtectedRoute>} />
            <Route path="transport/drivers" element={<ProtectedRoute allowedRoles={['TRANSPORT_STAFF', 'ADMIN']}><div>Drivers</div></ProtectedRoute>} />
            <Route path="transport/vehicles" element={<ProtectedRoute allowedRoles={['TRANSPORT_STAFF', 'ADMIN']}><div>Vehicles</div></ProtectedRoute>} />
            
            {/* Returns Routes */}
            <Route path="returns" element={<ProtectedRoute allowedRoles={['TRANSPORT_STAFF']}><ReturnsDashboard /></ProtectedRoute>} />
            <Route path="returns/jobs/:jobId" element={<ProtectedRoute allowedRoles={['TRANSPORT_STAFF']}> <ReturnDetailPage /> </ProtectedRoute>} />

            {/* Finance Routes */}
            <Route path="finance/invoices" element={<ProtectedRoute allowedRoles={['FINANCE_STAFF']}><FinanceDashboard /></ProtectedRoute>} />
            <Route path="finance/invoices/:invoiceId" element={<ProtectedRoute allowedRoles={['FINANCE_STAFF']}><InvoiceDetailPage /></ProtectedRoute>} />
            <Route path="finance/payments" element={<ProtectedRoute allowedRoles={['FINANCE_STAFF']}><div>Payments</div></ProtectedRoute>} />
            
            <Route path="reports" element={<ProtectedRoute allowedRoles={['FINANCE_STAFF', 'ADMIN']}><ReportsPage /></ProtectedRoute>} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
