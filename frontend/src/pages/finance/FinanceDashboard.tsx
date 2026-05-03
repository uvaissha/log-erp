import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatCents, formatDate } from '../../lib/utils';
import { 
  DollarSign, ArrowUpRight, TrendingUp, 
  Clock, FileText, ArrowRight, Loader2,
  PieChart, Download
} from 'lucide-react';

export const FinanceDashboard = () => {
  const navigate = useNavigate();

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ['finance', 'summary'],
    queryFn: async () => {
      const response = await api.get('/finance/reports/summary');
      return response.data;
    },
  });

  const { data: outstanding, isLoading: loadingOutstanding } = useQuery({
    queryKey: ['finance', 'outstanding'],
    queryFn: async () => {
      const response = await api.get('/finance/invoices/outstanding');
      return response.data;
    },
  });

  if (loadingSummary || loadingOutstanding) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Finance & Billing</h1>
          <p className="text-slate-500">Manage accounts receivable and monitor revenue KPIs</p>
        </div>
        <button className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm text-sm font-bold">
          <Download className="w-4 h-4 mr-2" />
          Export Statements
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard 
          label="Total Revenue" 
          value={formatCents(summary?.totalRevenue || 0)} 
          icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
          color="bg-emerald-50"
        />
        <KPICard 
          label="Outstanding" 
          value={formatCents(summary?.totalOutstanding || 0)} 
          icon={<DollarSign className="w-5 h-5 text-amber-600" />}
          color="bg-amber-50"
        />
        <KPICard 
          label="Total Invoices" 
          value={summary?.totalInvoices || 0} 
          icon={<FileText className="w-5 h-5 text-indigo-600" />}
          color="bg-indigo-50"
        />
        <KPICard 
          label="Unpaid Jobs" 
          value={outstanding?.length || 0} 
          icon={<Clock className="w-5 h-5 text-red-600" />}
          color="bg-red-50"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Outstanding Invoices Table */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-500" />
            Outstanding Invoices
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Invoice No.</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Balance</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Due Date</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {outstanding?.map((inv: any) => (
                    <tr key={inv.id} className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => navigate(`/finance/invoices/${inv.id}`)}>
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900">{inv.invoiceNumber}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">{inv.job?.jobNumber}</p>
                      </td>
                      <td className="px-6 py-4"><StatusBadge status={inv.status} /></td>
                      <td className="px-6 py-4 font-bold text-slate-700">{formatCents(inv.balanceCents)}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">{inv.dueDate ? formatDate(inv.dueDate) : 'N/A'}</td>
                      <td className="px-6 py-4 text-right">
                        <ArrowRight className="w-4 h-4 text-slate-300 ml-auto" />
                      </td>
                    </tr>
                  ))}
                  {outstanding?.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-20 text-center text-slate-400">
                        No outstanding invoices.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Status Breakdown Sidebar */}
        <div className="space-y-6">
           <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <PieChart className="w-4 h-4 text-indigo-600" />
                Invoice Breakdown
              </h3>
              <div className="space-y-3">
                {Object.entries(summary?.byStatus || {}).map(([status, count]: any) => (
                  <div key={status} className="flex items-center justify-between">
                    <StatusBadge status={status} />
                    <span className="text-sm font-bold text-slate-700">{count}</span>
                  </div>
                ))}
              </div>
           </section>

           <section className="bg-indigo-600 p-6 rounded-2xl shadow-lg shadow-indigo-100 text-white">
              <h3 className="text-sm font-bold uppercase tracking-wider opacity-80 mb-2">Collections Progress</h3>
              <p className="text-3xl font-bold mb-4">
                {summary?.totalRevenue > 0 ? 
                  Math.round((summary.totalRevenue / (summary.totalRevenue + summary.totalOutstanding)) * 100) : 0}%
              </p>
              <div className="w-full bg-indigo-500/50 rounded-full h-1.5 mb-2">
                <div 
                  className="bg-white h-1.5 rounded-full" 
                  style={{ width: `${summary?.totalRevenue > 0 ? (summary.totalRevenue / (summary.totalRevenue + summary.totalOutstanding)) * 100 : 0}%` }} 
                />
              </div>
              <p className="text-[10px] opacity-70">Percentage of total invoiced amount collected to date.</p>
           </section>
        </div>
      </div>
    </div>
  );
};

const KPICard = ({ label, value, icon, color }: any) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all">
    <div className="flex justify-between items-start mb-4">
      <div className={`p-2.5 rounded-xl ${color}`}>
        {icon}
      </div>
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Live</span>
    </div>
    <p className="text-xs font-bold text-slate-400 uppercase tracking-tight mb-1">{label}</p>
    <p className="text-2xl font-bold text-slate-900">{value}</p>
  </div>
);
