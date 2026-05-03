import React from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { formatCents } from '../../lib/utils';
import { 
  BarChart3, PieChart, TrendingUp, 
  Users, Calendar, Download, 
  Loader2, ArrowUpRight, ArrowDownRight 
} from 'lucide-react';

export const ReportsPage = () => {
  const { data: reportData, isLoading } = useQuery({
    queryKey: ['finance-reports'],
    queryFn: async () => {
      const response = await api.get('/finance/reports/full');
      return response.data;
    },
  });

  if (isLoading) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  return (
    <div className="space-y-8 pb-20">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Financial Reports</h1>
          <p className="text-slate-500">Analyze revenue trends and collection performance</p>
        </div>
        <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm text-sm font-bold flex items-center gap-2">
          <Download className="w-4 h-4" />
          Download PDF
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Revenue Trend Chart (CSS-based Mock) */}
        <div className="lg:col-span-2 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-600" />
              Monthly Revenue Trend (AED)
            </h2>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
              <ArrowUpRight className="w-3 h-3" />
              +12.5% vs Last Year
            </div>
          </div>
          
          <div className="h-64 flex items-end gap-4 pt-10 px-4">
            {reportData?.monthlyRevenue?.map((m: any, i: number) => (
              <div key={m.month} className="flex-1 group relative">
                <div 
                  className="bg-indigo-500 hover:bg-indigo-600 transition-all rounded-t-lg relative"
                  style={{ height: `${(m.amount / reportData.maxRevenue) * 100}%` }}
                >
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-slate-900 text-white px-2 py-1 rounded text-[10px] font-bold whitespace-nowrap z-10">
                    {formatCents(m.amount)}
                  </div>
                </div>
                <div className="mt-4 text-[10px] font-bold text-slate-400 text-center uppercase tracking-tighter">
                  {m.month.substring(0, 3)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Invoice Aging */}
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-indigo-600" />
            Aging of Outstanding
          </h2>
          <div className="space-y-4">
            <AgingBar label="Current (< 30 days)" value={reportData?.aging?.current} total={reportData?.totalOutstanding} color="bg-emerald-500" />
            <AgingBar label="31-60 Days" value={reportData?.aging?.over30} total={reportData?.totalOutstanding} color="bg-amber-500" />
            <AgingBar label="61-90 Days" value={reportData?.aging?.over60} total={reportData?.totalOutstanding} color="bg-orange-500" />
            <AgingBar label="90+ Days" value={reportData?.aging?.over90} total={reportData?.totalOutstanding} color="bg-red-500" />
          </div>
          <div className="pt-6 border-t border-slate-50">
            <div className="flex justify-between items-center text-sm font-bold">
              <span className="text-slate-500">Total Outstanding</span>
              <span className="text-slate-900">{formatCents(reportData?.totalOutstanding || 0)}</span>
            </div>
          </div>
        </div>

        {/* Top Customers */}
        <div className="lg:col-span-1 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            Top Revenue Customers
          </h2>
          <div className="space-y-6">
            {reportData?.topCustomers?.map((c: any, i: number) => (
              <div key={c.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-300">#{i + 1}</span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{c.name}</p>
                    <p className="text-[10px] text-slate-400 uppercase tracking-tight">{c.jobCount} Jobs Completed</p>
                  </div>
                </div>
                <p className="text-sm font-bold text-slate-700">{formatCents(c.totalRevenue)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Key Metrics Summary */}
        <div className="lg:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricBox label="Avg. Payment Time" value={`${reportData?.avgPaymentDays || 0} Days`} icon={<Calendar className="w-4 h-4" />} />
          <MetricBox label="Collection Ratio" value={`${reportData?.collectionRatio || 0}%`} icon={<TrendingUp className="w-4 h-4" />} />
          <MetricBox label="New Jobs (MTD)" value={reportData?.newJobsCount || 0} icon={<BarChart3 className="w-4 h-4" />} />
          <MetricBox label="Revenue / Job" value={formatCents(reportData?.avgRevenuePerJob || 0)} icon={<TrendingUp className="w-4 h-4" />} />
        </div>
      </div>
    </div>
  );
};

const AgingBar = ({ label, value, total, color }: any) => {
  const percentage = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider">
        <span className="text-slate-500">{label}</span>
        <span className="text-slate-900">{formatCents(value)}</span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
        <div className={`${color} h-full rounded-full transition-all duration-1000`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
};

const MetricBox = ({ label, value, icon }: any) => (
  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
    <div className="flex items-center gap-2 text-slate-400 mb-1">
      {icon}
      <span className="text-[10px] font-bold uppercase tracking-tight">{label}</span>
    </div>
    <p className="text-lg font-bold text-slate-900">{value}</p>
  </div>
);
