import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';
import { 
  LayoutDashboard, 
  Briefcase, 
  Users, 
  History, 
  BarChart3, 
  FileText, 
  Truck, 
  RotateCcw, 
  CreditCard,
  Settings
} from 'lucide-react';

const navItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'CLEARING_STAFF', 'TRANSPORT_STAFF', 'FINANCE_STAFF'] },
  { label: 'All Jobs', path: '/admin/jobs', icon: Briefcase, roles: ['ADMIN'] },
  { label: 'Jobs Queue', path: '/clearing/jobs', icon: Briefcase, roles: ['CLEARING_STAFF'] },
  { label: 'Jobs Queue', path: '/transport/jobs', icon: Briefcase, roles: ['TRANSPORT_STAFF'] },
  { label: 'My Jobs', path: '/jobs', icon: Briefcase, roles: ['CUSTOMER'] },
  { label: 'Documents', path: '/clearing/documents', icon: FileText, roles: ['CLEARING_STAFF'] },
  { label: 'Drivers', path: '/transport/drivers', icon: Truck, roles: ['TRANSPORT_STAFF', 'ADMIN'] },
  { label: 'Vehicles', path: '/transport/vehicles', icon: Truck, roles: ['TRANSPORT_STAFF', 'ADMIN'] },
  { label: 'Returns', path: '/transport/returns', icon: RotateCcw, roles: ['TRANSPORT_STAFF'] },
  { label: 'Invoices', path: '/finance/invoices', icon: FileText, roles: ['FINANCE_STAFF'] },
  { label: 'My Invoices', path: '/invoices', icon: FileText, roles: ['CUSTOMER'] },
  { label: 'Payments', path: '/finance/payments', icon: CreditCard, roles: ['FINANCE_STAFF'] },
  { label: 'Users', path: '/admin/users', icon: Users, roles: ['ADMIN'] },
  { label: 'Audit Logs', path: '/admin/audit', icon: History, roles: ['ADMIN'] },
  { label: 'Reports', path: '/reports', icon: BarChart3, roles: ['ADMIN', 'FINANCE_STAFF'] },
];

export const Sidebar = () => {
  const { user } = useAuthStore();

  if (!user) return null;

  const filteredNav = navItems.filter((item) => item.roles.includes(user.role));

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col h-full shrink-0 overflow-y-auto border-r border-slate-800">
      <div className="p-6 flex items-center gap-3">
        <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
          <Truck className="w-5 h-5 text-white" />
        </div>
        <span className="text-xl font-bold text-white tracking-tight">LOG ERP</span>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1">
        {filteredNav.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/20'
                  : 'hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <item.icon className="w-4 h-4 shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center">
            <span className="text-xs font-bold text-white">
              {user.email[0].toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user.email}</p>
            <p className="text-xs text-slate-500 truncate capitalize">{user.role.replace(/_/g, ' ').toLowerCase()}</p>
          </div>
        </div>
      </div>
    </aside>
  );
};
