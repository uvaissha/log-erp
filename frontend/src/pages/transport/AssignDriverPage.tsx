import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import api from '../../lib/api';
import { 
  ArrowLeft, Truck, User, Calendar, 
  MapPin, Loader2, Save, AlertCircle 
} from 'lucide-react';

export const AssignDriverPage = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    driverId: '',
    vehicleId: '',
    scheduledAt: '',
    origin: '',
    destination: '',
  });

  const { data: job } = useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      const response = await api.get(`/jobs/${jobId}`);
      return response.data;
    },
  });

  const { data: drivers, isLoading: loadingDrivers } = useQuery({
    queryKey: ['drivers'],
    queryFn: async () => {
      const response = await api.get('/transport/drivers');
      return response.data;
    },
  });

  const { data: vehicles, isLoading: loadingVehicles } = useQuery({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const response = await api.get('/transport/vehicles');
      return response.data;
    },
  });

  const assignMutation = useMutation({
    mutationFn: (data: any) => api.post(`/transport/jobs/${jobId}/assign`, data),
    onSuccess: () => {
      navigate('/transport/jobs');
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Assignment failed.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    assignMutation.mutate({
      ...formData,
      scheduledAt: new Date(formData.scheduledAt).toISOString(),
    });
  };

  if (loadingDrivers || loadingVehicles) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Assign Transport: {job?.jobNumber}</h1>
          <p className="text-slate-500 text-sm">Schedule delivery and assign logistics resources</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
          <p className="text-red-700 text-sm font-medium">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xl shadow-slate-200/50 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Driver Selection */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <User className="w-4 h-4 text-indigo-600" />
              Select Driver
            </label>
            <select
              required
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 outline-none bg-white"
              value={formData.driverId}
              onChange={e => setFormData({ ...formData, driverId: e.target.value })}
            >
              <option value="">Select a driver...</option>
              {drivers?.map((d: any) => (
                <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>
              ))}
            </select>
          </div>

          {/* Vehicle Selection */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <Truck className="w-4 h-4 text-indigo-600" />
              Select Vehicle
            </label>
            <select
              required
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 outline-none bg-white"
              value={formData.vehicleId}
              onChange={e => setFormData({ ...formData, vehicleId: e.target.value })}
            >
              <option value="">Select a vehicle...</option>
              {vehicles?.map((v: any) => (
                <option key={v.id} value={v.id}>{v.plateNumber} ({v.type})</option>
              ))}
            </select>
          </div>

          {/* Scheduling */}
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              Scheduled Date & Time
            </label>
            <input
              required
              type="datetime-local"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 outline-none"
              value={formData.scheduledAt}
              onChange={e => setFormData({ ...formData, scheduledAt: e.target.value })}
            />
          </div>

          {/* Route Details */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-indigo-600" />
              Origin (Pickup)
            </label>
            <input
              required
              type="text"
              placeholder="e.g. Jebel Ali Port"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 outline-none"
              value={formData.origin}
              onChange={e => setFormData({ ...formData, origin: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-indigo-600" />
              Destination (Delivery)
            </label>
            <input
              required
              type="text"
              placeholder="e.g. Warehouse A, Dubai"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 outline-none"
              value={formData.destination}
              onChange={e => setFormData({ ...formData, destination: e.target.value })}
            />
          </div>
        </div>

        <div className="pt-6 border-t border-slate-100">
          <button
            type="submit"
            disabled={assignMutation.isPending}
            className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-2"
          >
            {assignMutation.isPending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Save className="w-5 h-5" />
                Confirm Assignment
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
