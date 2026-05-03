import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate } from '../../lib/utils';
import { 
  History, AlertTriangle, Clock, 
  ArrowRight, Loader2, Package, Calendar 
} from 'lucide-react';

export const ReturnsDashboard = () => {
  const navigate = useNavigate();

  const { data: overdue, isLoading: loadingOverdue } = useQuery({
    queryKey: ['returns', 'overdue'],
    queryFn: async () => {
      const response = await api.get('/returns/overdue');
      return response.data;
    },
  });

  const { data: activeReturns, isLoading: loadingActive } = useQuery({
    queryKey: ['jobs', 'returns-active'],
    queryFn: async () => {
      const response = await api.get('/jobs?status=DELIVERED,RETURN_PENDING,RETURN_IN_TRANSIT');
      return response.data.data;
    },
  });

  if (loadingOverdue || loadingActive) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Container Returns</h1>
        <p className="text-slate-500">Monitor empty container return deadlines and conditions</p>
      </div>

      {/* Overdue Alerts */}
      {overdue?.length > 0 && (
        <section className="bg-red-50 border border-red-100 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-red-700 font-bold">
            <AlertTriangle className="w-5 h-5" />
            <h2>Critical: Overdue Containers ({overdue.length})</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {overdue.map((rt: any) => (
              <div key={rt.id} className="bg-white p-4 rounded-xl border border-red-200 shadow-sm shadow-red-100/50">
                <div className="flex justify-between items-start mb-2">
                  <p className="font-bold text-slate-900 text-sm">{rt.job?.jobNumber}</p>
                  <span className="px-2 py-0.5 bg-red-100 text-red-600 rounded text-[10px] font-bold">
                    {rt.daysOverdue} DAYS OVERDUE
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-3">Deadline: {formatDate(rt.returnDeadline)}</p>
                <button 
                  onClick={() => navigate(`/returns/jobs/${rt.jobId}`)}
                  className="w-full py-1.5 bg-red-600 text-white rounded-lg text-[10px] font-bold hover:bg-red-700 transition-colors"
                >
                  RESOLVE NOW
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active Pipeline */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <History className="w-5 h-5 text-indigo-600" />
          Return Pipeline Tracking
          <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
            {activeReturns?.length || 0}
          </span>
        </h2>
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Job Number</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Container</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Deadline</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeReturns?.map((job: any) => {
                  const deadline = job.jobContainers?.[0]?.returnDeadline;
                  return (
                    <tr key={job.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-900">{job.jobNumber}</td>
                      <td className="px-6 py-4"><StatusBadge status={job.status} /></td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {job.jobContainers?.[0]?.container?.containerNumber || 'N/A'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {deadline ? formatDate(deadline) : 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => navigate(`/returns/jobs/${job.id}`)}
                          className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        >
                          <ArrowRight className="w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {activeReturns?.length === 0 && (
            <div className="py-20 text-center text-slate-400">
              <Package className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>No containers in the return pipeline.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
