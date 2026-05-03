import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate, formatCents } from '../../lib/utils';
import { 
  ArrowLeft, Clock, AlertTriangle, 
  CheckCircle2, Loader2, Save, Package, 
  Trash2, Plus, DollarSign
} from 'lucide-react';

export const ReturnDetailPage = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const [condition, setCondition] = useState('CLEAN');
  const [notes, setNotes] = useState('');
  const [showPenaltyForm, setShowPenaltyForm] = useState(false);
  const [penaltyAmount, setPenaltyAmount] = useState(0);

  const { data: job, isLoading } = useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      const response = await api.get(`/jobs/${jobId}`);
      return response.data;
    },
  });

  const initiateMutation = useMutation({
    mutationFn: () => api.post(`/returns/jobs/${jobId}/initiate`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['job', jobId] }),
  });

  const dispatchMutation = useMutation({
    mutationFn: (data: any) => api.patch(`/returns/jobs/${jobId}/dispatch`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['job', jobId] }),
  });

  const penaltyMutation = useMutation({
    mutationFn: () => api.post(`/returns/jobs/${jobId}/penalty`, {
      type: 'DAMAGE',
      amountCents: Math.round(penaltyAmount * 100),
      reason: 'Container damage reported during inspection',
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      setShowPenaltyForm(false);
      setPenaltyAmount(0);
    },
  });

  const completeMutation = useMutation({
    mutationFn: () => api.patch(`/returns/jobs/${jobId}/complete`, {
      condition,
      conditionNotes: notes,
    }),
    onSuccess: () => {
      navigate('/returns');
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Completion failed.');
    },
  });

  if (isLoading) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  const rt = job?.returnTracking;
  const isOverdue = rt?.isOverdue;
  const hasDamagePenalty = rt?.penalties?.some((p: any) => p.type === 'DAMAGE');

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Return Inspection: {job?.jobNumber}</h1>
          <p className="text-slate-500 text-sm">Container: {job?.jobContainers?.[0]?.container?.containerNumber}</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
          <p className="text-red-700 text-sm font-medium">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-8">
          {/* Deadline Info */}
          <section className={`p-6 rounded-2xl border flex items-center justify-between ${
            isOverdue ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'
          }`}>
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-xl ${isOverdue ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className={`text-xs font-bold uppercase tracking-wider ${isOverdue ? 'text-red-600' : 'text-green-600'}`}>
                  {isOverdue ? 'Container is Overdue' : 'Within Deadline'}
                </p>
                <p className="text-slate-700 font-medium">Return by: {formatDate(rt?.returnDeadline)}</p>
              </div>
            </div>
            {isOverdue && (
              <div className="text-right">
                <p className="text-2xl font-bold text-red-600">{rt?.detentionDays}</p>
                <p className="text-[10px] font-bold text-red-400 uppercase">Days Late</p>
              </div>
            )}
          </section>

          {/* Condition Form */}
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center gap-2 text-slate-900 font-semibold border-b border-slate-50 pb-4">
              <Package className="w-5 h-5 text-indigo-600" />
              <h2>Condition Inspection</h2>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {['CLEAN', 'DAMAGED', 'DETAINED'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setCondition(c)}
                    className={`py-3 px-4 rounded-xl text-sm font-bold border transition-all ${
                      condition === c 
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100' 
                        : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-tight">Inspection Notes</label>
                <textarea
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none h-24 resize-none text-sm"
                  placeholder="Describe any damages or detention reasons..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Penalties Section */}
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-50 pb-4">
              <div className="flex items-center gap-2 text-slate-900 font-semibold">
                <DollarSign className="w-5 h-5 text-indigo-600" />
                <h2>Applied Penalties</h2>
              </div>
              {!showPenaltyForm && (
                <button 
                  onClick={() => setShowPenaltyForm(true)}
                  className="text-xs font-bold text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> ADD PENALTY
                </button>
              )}
            </div>

            {showPenaltyForm && (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-slate-700 uppercase">New Damage Penalty</h4>
                  <button onClick={() => setShowPenaltyForm(false)} className="text-slate-400 hover:text-slate-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <input
                      type="number"
                      placeholder="Amount in AED"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none"
                      value={penaltyAmount || ''}
                      onChange={e => setPenaltyAmount(parseFloat(e.target.value))}
                    />
                  </div>
                  <button
                    onClick={() => penaltyMutation.mutate()}
                    disabled={!penaltyAmount || penaltyMutation.isPending}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              {rt?.penalties?.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between p-3 bg-slate-50/50 rounded-lg border border-slate-50">
                  <div>
                    <p className="text-xs font-bold text-slate-700">{p.type}</p>
                    <p className="text-[10px] text-slate-400">{p.reason}</p>
                  </div>
                  <p className="font-bold text-slate-900">{formatCents(p.amountCents)}</p>
                </div>
              ))}
              {(!rt?.penalties || rt.penalties.length === 0) && (
                <p className="text-sm text-slate-400 italic text-center py-4">No penalties applied yet.</p>
              )}
            </div>
          </section>
        </div>

        {/* Sidebar Status */}
        <div className="space-y-6">
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Return Phase</h3>
            <StatusBadge status={job?.status} />

            {job?.status === 'DELIVERED' && (
               <button
                onClick={() => initiateMutation.mutate()}
                className="w-full py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
              >
                Initiate Return Flow
              </button>
            )}

            {job?.status === 'RETURN_PENDING' && (
              <p className="text-xs text-slate-500 italic text-center">Waiting for transport dispatch...</p>
            )}

            {job?.status === 'RETURN_IN_TRANSIT' && (
              <button
                onClick={() => completeMutation.mutate()}
                disabled={condition === 'DAMAGED' && !hasDamagePenalty}
                className={`w-full py-3 rounded-xl text-sm font-bold transition-all shadow-lg ${
                  condition === 'DAMAGED' && !hasDamagePenalty
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-green-600 text-white hover:bg-green-700 shadow-green-100'
                }`}
              >
                Complete Return
              </button>
            )}

            {condition === 'DAMAGED' && !hasDamagePenalty && (
              <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <p className="text-[10px] text-red-700 font-medium leading-relaxed">
                  Container marked DAMAGED. You must create a DAMAGE penalty before completing.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
