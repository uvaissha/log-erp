import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Truck, MapPin, Calendar, ArrowRight, Loader2, User, ChevronRight } from 'lucide-react';

export const TransportDashboard = () => {
  const navigate = useNavigate();

  const { data: readyJobs, isLoading: loadingReady } = useQuery({
    queryKey: ['jobs', 'transport-ready'],
    queryFn: async () => {
      // Fetch CLEARED jobs ready for driver assignment
      const response = await api.get('/jobs?status=CLEARED');
      return response.data.data;
    },
  });

  const { data: activeJobs, isLoading: loadingActive } = useQuery({
    queryKey: ['jobs', 'transport-active'],
    queryFn: async () => {
      // Fetch DISPATCHED and IN_TRANSIT jobs
      const response = await api.get('/jobs?status=READY_FOR_DISPATCH,DISPATCHED,IN_TRANSIT');
      return response.data.data;
    },
  });

  if (loadingReady || loadingActive) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Transport & Dispatch</h1>
        <p className="text-slate-500">Manage fleet assignments and track active deliveries</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Assignment Queue */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Ready for Driver Assignment
            <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
              {readyJobs?.length || 0}
            </span>
          </h2>
          <div className="space-y-3">
            {readyJobs?.map((job: any) => (
              <TransportJobCard 
                key={job.id} 
                job={job} 
                actionLabel="Assign Driver"
                onClick={() => navigate(`/transport/jobs/${job.id}/assign`)} 
              />
            ))}
            {readyJobs?.length === 0 && (
              <p className="py-10 text-center text-slate-400 text-sm bg-slate-50 rounded-xl border-2 border-dashed border-slate-100">
                No jobs ready for assignment.
              </p>
            )}
          </div>
        </div>

        {/* Active Dispatch */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            Active Dispatch Tracking
            <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
              {activeJobs?.length || 0}
            </span>
          </h2>
          <div className="space-y-3">
            {activeJobs?.map((job: any) => (
              <TransportJobCard 
                key={job.id} 
                job={job} 
                actionLabel="Update Progress"
                onClick={() => navigate(`/jobs/${job.id}`)} 
              />
            ))}
            {activeJobs?.length === 0 && (
              <p className="py-10 text-center text-slate-400 text-sm bg-slate-50 rounded-xl border-2 border-dashed border-slate-100">
                No active transport jobs.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const TransportJobCard = ({ job, onClick, actionLabel }: any) => {
  const currentTransport = job.transportJobs?.find((tj: any) => tj.status !== 'COMPLETED' && tj.status !== 'CANCELLED');
  
  return (
    <div
      onClick={onClick}
      className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer group"
    >
      <div className="flex justify-between items-start mb-4">
        <div>
          <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{job.jobNumber}</p>
          <p className="text-xs text-slate-500">B/L: {job.shipment?.blNumber}</p>
        </div>
        <StatusBadge status={job.status} />
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="flex items-start gap-2">
          <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5" />
          <div className="text-xs">
            <p className="text-slate-400 font-bold uppercase tracking-tight">Destination</p>
            <p className="text-slate-700 font-medium">{job.shipment?.destinationPort || 'N/A'}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <User className="w-3.5 h-3.5 text-slate-400 mt-0.5" />
          <div className="text-xs">
            <p className="text-slate-400 font-bold uppercase tracking-tight">Assigned Driver</p>
            <p className="text-slate-700 font-medium">
              {currentTransport?.driver ? `${currentTransport.driver.firstName} ${currentTransport.driver.lastName}` : 'Unassigned'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-slate-50">
        <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
          {actionLabel} <ChevronRight className="w-3 h-3" />
        </span>
        {currentTransport?.vehicle && (
          <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-500 font-bold">
            {currentTransport.vehicle.plateNumber}
          </span>
        )}
      </div>
    </div>
  );
};
