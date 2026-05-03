import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import api from '../../lib/api';
import { ArrowLeft, ArrowRight, Save, Loader2, Package, Truck, AlertCircle } from 'lucide-react';

export const CreateJobPage = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    // Shipment Info
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    blNumber: '',
    origin: '',
    destination: '',
    shippingLine: '',
    vesselName: '',
    eta: '',
    
    // Container Info
    containerNumber: '',
    containerType: 'DRY_20',
    returnDeadline: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const mutation = useMutation({
    mutationFn: (data: any) => api.post('/jobs', data),
    onSuccess: (response) => {
      navigate(`/jobs/${response.data.id}`);
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Failed to create job');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 2) {
      setStep(step + 1);
      return;
    }

    mutation.mutate({
      shipment: {
        customerName: formData.customerName,
        customerEmail: formData.customerEmail,
        customerPhone: formData.customerPhone,
        blNumber: formData.blNumber,
        origin: formData.origin,
        destination: formData.destination,
        shippingLine: formData.shippingLine,
        vesselName: formData.vesselName,
        eta: new Date(formData.eta).toISOString(),
      },
      containers: [
        {
          containerNumber: formData.containerNumber,
          type: formData.containerType,
          returnDeadline: new Date(formData.returnDeadline).toISOString(),
        }
      ]
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Create New Job</h1>
          <p className="text-slate-500 text-sm">Step {step} of 2: {step === 1 ? 'Shipment Details' : 'Container Details'}</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex gap-2 h-1.5">
        <div className={`flex-1 rounded-full transition-all duration-500 ${step >= 1 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
        <div className={`flex-1 rounded-full transition-all duration-500 ${step >= 2 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3 animate-shake">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-red-700 text-sm font-medium">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200 space-y-6">
        {step === 1 ? (
          <div className="space-y-6">
            <div className="flex items-center gap-2 text-indigo-600 font-semibold border-b border-indigo-50 pb-2">
              <Package className="w-5 h-5" />
              <h2>Shipment Information</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Customer Name</label>
                <input
                  required
                  type="text"
                  name="customerName"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. Acme Corp"
                  value={formData.customerName}
                  onChange={handleChange}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Customer Email</label>
                <input
                  required
                  type="email"
                  name="customerEmail"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="email@example.com"
                  value={formData.customerEmail}
                  onChange={handleChange}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">B/L Number</label>
                <input
                  required
                  type="text"
                  name="blNumber"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="Bill of Lading"
                  value={formData.blNumber}
                  onChange={handleChange}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">ETA</label>
                <input
                  required
                  type="datetime-local"
                  name="eta"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  value={formData.eta}
                  onChange={handleChange}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Origin Port</label>
                <input
                  required
                  type="text"
                  name="origin"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. Shanghai"
                  value={formData.origin}
                  onChange={handleChange}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Destination Port</label>
                <input
                  required
                  type="text"
                  name="destination"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. Jebel Ali"
                  value={formData.destination}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-2 text-indigo-600 font-semibold border-b border-indigo-50 pb-2">
              <Truck className="w-5 h-5" />
              <h2>Container Information</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Container Number</label>
                <input
                  required
                  type="text"
                  name="containerNumber"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. MSCU1234567"
                  value={formData.containerNumber}
                  onChange={handleChange}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Container Type</label>
                <select
                  name="containerType"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all bg-white"
                  value={formData.containerType}
                  onChange={handleChange}
                >
                  <option value="DRY_20">20ft Dry</option>
                  <option value="DRY_40">40ft Dry</option>
                  <option value="REEFER_20">20ft Reefer</option>
                  <option value="REEFER_40">40ft Reefer</option>
                  <option value="FLAT_RACK">Flat Rack</option>
                  <option value="OPEN_TOP">Open Top</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Return Deadline</label>
                <input
                  required
                  type="datetime-local"
                  name="returnDeadline"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  value={formData.returnDeadline}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 flex justify-between gap-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="px-6 py-2.5 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={mutation.isPending}
            className={`px-8 py-2.5 rounded-lg text-white font-medium shadow-lg transition-all flex items-center gap-2 ${
              mutation.isPending 
                ? 'bg-slate-400 cursor-not-allowed' 
                : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200'
            }`}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : step === 1 ? (
              <>
                Next Step
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Complete Creation
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
