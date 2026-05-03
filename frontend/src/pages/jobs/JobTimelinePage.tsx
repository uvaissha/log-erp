import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { 
  ArrowLeft, Clock, User, Activity, 
  ChevronRight, AlertCircle, Loader2,
  FileText, Shield, Truck, DollarSign, Package
} from 'lucide-react';

export const JobTimelinePage = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();

  const { data: logs, isLoading, isError } = useQuery({
    queryKey: ['job-timeline', jobId],
    queryFn: async () => {
      const response = await api.get(`/jobs/${jobId}/timeline`);
      return response.data;
    },
  });

  const getActionIcon = (action: string) => {
    if (action.includes('CREATED')) return <Package className="w-4 h-4" />;
    if (action.includes('CLEARING')) return <Shield className="w-4 h-4" />;
    if (action.includes('TRANSPORT') || action.includes('DRIVER')) return <Truck className="w-4 h-4" />;
    if (action.includes('DOCUMENT')) return <FileText className="w-4 h-4" />;
    if (action.includes('PAYMENT') || action.includes('INVOICE')) return <DollarSign className="w-4 h-4" />;
    return <Activity className="w-4 h-4" />;
  };

  const getStatusColor = (status: string) => {
    if (status === 'COMPLETED' || status === 'DELIVERED' || status === 'PAID') return 'text-green-600';
    if (status === 'CANCELLED') return 'text-red-600';
    return 'text-indigo-600';
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      <p className="text-slate-500">Loading timeline...</p>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Job History</h1>
          <p className="text-slate-500 text-sm">Chronological log of all actions and status changes</p>
        </div>
      </div>

      {isError ? (
        <div className="bg-red-50 p-6 rounded-2xl border border-red-100 text-center">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <p className="text-red-700 font-medium">Failed to load timeline history.</p>
        </div>
      ) : logs?.length === 0 ? (
        <div className="bg-slate-50 p-10 rounded-2xl border border-slate-100 text-center">
          <p className="text-slate-500 font-medium">No history found for this job.</p>
        </div>
      ) : (
        <div className="relative space-y-8 before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
          {logs.map((log: any, index: number) => (
            <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group">
              {/* Dot */}
              <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-white shadow group-hover:shadow-indigo-100 group-hover:border-indigo-100 transition-all z-10 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2">
                <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                  {getActionIcon(log.action)}
                </div>
              </div>

              {/* Card */}
              <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-100 transition-all">
                <div className="flex items-center justify-between space-x-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 capitalize">{log.action.replace(/_/g, ' ').toLowerCase()}</span>
                    {log.action === 'STATUS_CHANGED' && (
                      <div className="flex items-center text-xs">
                        <span className="text-slate-400 line-through">{log.oldValue}</span>
                        <ChevronRight className="w-3 h-3 text-slate-400 mx-1" />
                        <span className={`font-bold ${getStatusColor(log.newValue)}`}>{log.newValue}</span>
                      </div>
                    )}
                  </div>
                  <time className="text-xs font-medium text-indigo-500 whitespace-nowrap">{formatDate(log.createdAt)}</time>
                </div>
                
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <User className="w-3 h-3" />
                  <span>By {log.user?.firstName || 'System'}</span>
                  <span className="text-slate-300">•</span>
                  <Activity className="w-3 h-3" />
                  <span>{log.entityType}</span>
                </div>

                {log.action !== 'STATUS_CHANGED' && (log.oldValue || log.newValue) && (
                   <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <pre className="text-[10px] text-slate-600 overflow-x-auto">
                        {JSON.stringify(log.newValue || log.oldValue, null, 2)}
                      </pre>
                   </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
