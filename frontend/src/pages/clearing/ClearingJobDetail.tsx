import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate } from '../../lib/utils';
import { 
  ArrowLeft, Shield, CheckCircle2, AlertCircle, 
  Loader2, DollarSign, FileText, CheckSquare, Square
} from 'lucide-react';

export const ClearingJobDetail = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data: job, isLoading } = useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      const response = await api.get(`/jobs/${jobId}`);
      return response.data;
    },
  });

  // State for charges (in AED)
  const [charges, setCharges] = useState({
    customsDuty: 0,
    portCharges: 0,
    agentFees: 0,
    inspectionFees: 0,
    otherCharges: 0,
  });

  const totalCharges = Object.values(charges).reduce((a, b) => a + b, 0);

  const startMutation = useMutation({
    mutationFn: () => api.post(`/clearing/jobs/${jobId}/start`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['job', jobId] }),
  });

  const verifyDocMutation = useMutation({
    mutationFn: (docId: string) => api.patch(`/clearing/documents/${docId}/verify`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['job', jobId] }),
  });

  const updateChargesMutation = useMutation({
    mutationFn: () => api.patch(`/clearing/jobs/${jobId}/charges`, {
      customsDuty: Math.round(charges.customsDuty * 100),
      portCharges: Math.round(charges.portCharges * 100),
      agentFees: Math.round(charges.agentFees * 100),
      inspectionFees: Math.round(charges.inspectionFees * 100),
      otherCharges: Math.round(charges.otherCharges * 100),
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['job', jobId] }),
  });

  const approveMutation = useMutation({
    mutationFn: () => api.patch(`/clearing/jobs/${jobId}/approve`),
    onSuccess: () => {
      navigate('/clearing/jobs');
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Approval failed. Ensure all documents are verified.');
    },
  });

  if (isLoading) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  const requiredDocs = ['BILL_OF_LADING', 'COMMERCIAL_INVOICE', 'PACKING_LIST', 'CUSTOMS_DECLARATION'];
  const uploadedDocs = job?.documents || [];
  const allVerified = requiredDocs.every(type => 
    uploadedDocs.find((d: any) => d.type === type && d.isVerified)
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customs Clearance: {job?.jobNumber}</h1>
          <p className="text-slate-500 text-sm">Customer: {job?.shipment?.customerName}</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
          <p className="text-red-700 text-sm font-medium">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-8">
          {/* Document Verification */}
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center gap-2 text-slate-900 font-semibold border-b border-slate-50 pb-4">
              <CheckSquare className="w-5 h-5 text-indigo-600" />
              <h2>Required Document Verification</h2>
            </div>
            <div className="space-y-3">
              {requiredDocs.map(type => {
                const doc = uploadedDocs.find((d: any) => d.type === type);
                return (
                  <div key={type} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <span className="text-sm font-medium text-slate-700">{type.replace(/_/g, ' ')}</span>
                    </div>
                    {doc ? (
                      <div className="flex items-center gap-3">
                        {doc.isVerified ? (
                          <span className="text-xs font-bold text-green-600 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> VERIFIED
                          </span>
                        ) : (
                          <button
                            onClick={() => verifyDocMutation.mutate(doc.id)}
                            className="text-xs font-bold text-indigo-600 hover:underline"
                          >
                            VERIFY NOW
                          </button>
                        )}
                        <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-slate-400 hover:text-slate-600 underline">View File</a>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-red-500">MISSING</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Charges Form */}
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center gap-2 text-slate-900 font-semibold border-b border-slate-50 pb-4">
              <DollarSign className="w-5 h-5 text-indigo-600" />
              <h2>Customs & Port Charges (AED)</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Object.keys(charges).map(key => (
                <div key={key} className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-tight">{key.replace(/([A-Z])/g, ' $1')}</label>
                  <input
                    type="number"
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    value={charges[key as keyof typeof charges]}
                    onChange={e => setCharges({ ...charges, [key]: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              ))}
            </div>
            <div className="pt-4 flex items-center justify-between border-t border-slate-50">
              <p className="text-sm text-slate-500">Estimated Total: <span className="text-slate-900 font-bold">AED {totalCharges.toFixed(2)}</span></p>
              <button
                onClick={() => updateChargesMutation.mutate()}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-200 transition-colors"
              >
                Save Charges
              </button>
            </div>
          </section>
        </div>

        {/* Sidebar Actions */}
        <div className="space-y-6">
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Clearance Status</h3>
            <StatusBadge status={job?.status} />
            
            {job?.status === 'PENDING_CLEARANCE' && (
              <button
                onClick={() => startMutation.mutate()}
                className="w-full py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
              >
                Start Clearing
              </button>
            )}

            {job?.status === 'UNDER_CLEARANCE' && (
              <button
                onClick={() => approveMutation.mutate()}
                disabled={!allVerified}
                className={`w-full py-3 rounded-xl text-sm font-bold transition-all shadow-lg ${
                  allVerified 
                    ? 'bg-green-600 text-white hover:bg-green-700 shadow-green-100' 
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                }`}
              >
                Approve Clearance
              </button>
            )}
            
            {!allVerified && job?.status === 'UNDER_CLEARANCE' && (
              <p className="text-[10px] text-red-500 font-medium">All required documents must be uploaded and verified before approval.</p>
            )}
          </section>

          <section className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Quick Info</h3>
            <div className="space-y-3">
              <InfoBox label="B/L Number" value={job?.shipment?.blNumber} />
              <InfoBox label="Origin" value={job?.shipment?.originPort} />
              <InfoBox label="Destination" value={job?.shipment?.destinationPort} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

const InfoBox = ({ label, value }: any) => (
  <div>
    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{label}</p>
    <p className="text-sm font-medium text-slate-700">{value || 'N/A'}</p>
  </div>
);
