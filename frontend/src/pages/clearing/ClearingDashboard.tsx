import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate } from '../../lib/utils';
import { Shield, ArrowRight, Loader2, Search } from 'lucide-react';

export const ClearingDashboard = () => {
  const navigate = useNavigate();

  const { data: pendingJobs, isLoading: loadingPending } = useQuery({
    queryKey: ['jobs', 'clearing-pending'],
    queryFn: async () => {
      const response = await api.get('/jobs?status=PENDING_CLEARANCE');
      return response.data.data;
    },
  });

  const { data: underClearanceJobs, isLoading: loadingUnder } = useQuery({
    queryKey: ['jobs', 'clearing-under'],
    queryFn: async () => {
      const response = await api.get('/jobs?status=UNDER_CLEARANCE');
      return response.data.data;
    },
  });

  if (loadingPending || loadingUnder) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      <p className="text-slate-500">Loading clearing queue...</p>
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Customs Clearing Dashboard</h1>
        <p className="text-slate-500">Manage customs documentation and duty payments</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Pending Clearance */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Pending Clearance
              <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
                {pendingJobs?.length || 0}
              </span>
            </h2>
          </div>
          <div className="space-y-3">
            {pendingJobs?.map((job: any) => (
              <ClearingJobCard key={job.id} job={job} onClick={() => navigate(`/clearing/jobs/${job.id}`)} />
            ))}
            {pendingJobs?.length === 0 && (
              <p className="py-10 text-center text-slate-400 text-sm bg-slate-50 rounded-xl border-2 border-dashed border-slate-100">
                No jobs pending clearance.
              </p>
            )}
          </div>
        </div>

        {/* Under Clearance */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
              Under Clearance
              <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
                {underClearanceJobs?.length || 0}
              </span>
            </h2>
          </div>
          <div className="space-y-3">
            {underClearanceJobs?.map((job: any) => (
              <ClearingJobCard key={job.id} job={job} onClick={() => navigate(`/clearing/jobs/${job.id}`)} />
            ))}
            {underClearanceJobs?.length === 0 && (
              <p className="py-10 text-center text-slate-400 text-sm bg-slate-50 rounded-xl border-2 border-dashed border-slate-100">
                No jobs currently under clearance.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const ClearingJobCard = ({ job, onClick }: any) => (
  <div
    onClick={onClick}
    className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer group"
  >
    <div className="flex justify-between items-start mb-3">
      <div>
        <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{job.jobNumber}</p>
        <p className="text-xs text-slate-500">{job.shipment?.customerName}</p>
      </div>
      <StatusBadge status={job.status} />
    </div>
    <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-50">
      <div className="flex items-center gap-4 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
        <div>
          <p>Origin</p>
          <p className="text-slate-600">{job.shipment?.originPort || 'N/A'}</p>
        </div>
        <div className="w-px h-6 bg-slate-100" />
        <div>
          <p>B/L Number</p>
          <p className="text-slate-600">{job.shipment?.blNumber}</p>
        </div>
      </div>
      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all" />
    </div>
  </div>
);
