import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate, formatCents } from '../../lib/utils';
import { 
  ArrowLeft, DollarSign, CreditCard, Clock, 
  History, Loader2, Save, AlertCircle, FileText,
  Download, Printer
} from 'lucide-react';

export const InvoiceDetailPage = () => {
  const { invoiceId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [paymentRef, setPaymentRef] = useState('');

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: async () => {
      const response = await api.get(`/finance/invoices/${invoiceId}`);
      return response.data;
    },
  });

  const paymentMutation = useMutation({
    mutationFn: () => api.post(`/finance/invoices/${invoiceId}/payments`, {
      amountCents: Math.round(paymentAmount * 100),
      method: paymentMethod,
      referenceNumber: paymentRef,
      paidAt: new Date().toISOString(),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] });
      setPaymentAmount(0);
      setPaymentRef('');
      setError(null);
    },
    onError: (err: any) => {
      setError(err.response?.data?.message || 'Failed to record payment.');
    },
  });

  if (isLoading) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{invoice?.invoiceNumber}</h1>
              <StatusBadge status={invoice?.status} />
            </div>
            <p className="text-slate-500 text-sm">Job Reference: {invoice?.job?.jobNumber}</p>
          </div>
        </div>
        <div className="flex gap-2">
           <button className="inline-flex items-center px-4 py-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm font-bold">
            <Printer className="w-4 h-4 mr-2" />
            Print PDF
          </button>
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
          {/* Billing Breakdown */}
          <section className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-8">
             <div className="flex items-center gap-2 text-slate-900 font-bold border-b border-slate-50 pb-4">
                <FileText className="w-5 h-5 text-indigo-600" />
                <h2>Billing Breakdown</h2>
             </div>
             
             <div className="space-y-4">
                <BillingRow label="Clearing Charges" value={formatCents(invoice?.clearingChargesCents)} />
                <BillingRow label="Transport Charges" value={formatCents(invoice?.transportChargesCents)} />
                <BillingRow label="Detention & Penalties" value={formatCents(invoice?.penaltiesCents)} color="text-red-600" />
                <BillingRow label="Other Charges" value={formatCents(invoice?.otherChargesCents)} />
                <div className="pt-4 border-t border-slate-100 flex justify-between items-center text-sm">
                  <span className="text-slate-500 font-medium">Subtotal</span>
                  <span className="text-slate-900 font-bold">{formatCents(invoice?.totalCents - (invoice?.taxCents || 0))}</span>
                </div>
                <BillingRow label="VAT (5%)" value={formatCents(invoice?.taxCents)} />
                <div className="pt-4 border-t-2 border-slate-900 flex justify-between items-center">
                  <span className="text-lg font-bold text-slate-900">Total Due</span>
                  <span className="text-2xl font-bold text-indigo-600">{formatCents(invoice?.totalCents)}</span>
                </div>
             </div>
          </section>

          {/* Payment History */}
          <section className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
             <div className="flex items-center gap-2 text-slate-900 font-bold border-b border-slate-50 pb-4">
                <History className="w-5 h-5 text-indigo-600" />
                <h2>Payment History</h2>
             </div>
             <div className="space-y-4">
                {invoice?.payments?.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                        <DollarSign className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{p.method.replace(/_/g, ' ')}</p>
                        <p className="text-[10px] text-slate-500 font-medium uppercase tracking-tight">Ref: {p.referenceNumber || 'N/A'}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900">{formatCents(p.amountCents)}</p>
                      <p className="text-[10px] text-slate-400">{formatDate(p.paidAt)}</p>
                    </div>
                  </div>
                ))}
                {(!invoice?.payments || invoice.payments.length === 0) && (
                   <p className="text-sm text-slate-400 italic text-center py-10">No payments recorded for this invoice.</p>
                )}
             </div>
          </section>
        </div>

        {/* Payment Recording Form */}
        <div className="space-y-6">
           <section className="bg-indigo-600 p-6 rounded-2xl shadow-xl shadow-indigo-100 text-white space-y-6">
              <div className="flex items-center gap-2 font-bold text-white/90">
                <CreditCard className="w-5 h-5" />
                <h3>Record Payment</h3>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                   <label className="text-[10px] font-bold text-indigo-200 uppercase tracking-widest">Amount to Pay</label>
                   <input
                    type="number"
                    className="w-full bg-indigo-500 text-white px-4 py-2.5 rounded-lg placeholder-indigo-300 outline-none focus:ring-2 focus:ring-white/20"
                    placeholder="0.00"
                    value={paymentAmount || ''}
                    onChange={e => setPaymentAmount(parseFloat(e.target.value))}
                   />
                   <p className="text-[10px] text-indigo-200 italic">Remaining Balance: {formatCents(invoice?.balanceCents)}</p>
                </div>

                <div className="space-y-1.5">
                   <label className="text-[10px] font-bold text-indigo-200 uppercase tracking-widest">Method</label>
                   <select
                    className="w-full bg-indigo-500 text-white px-4 py-2.5 rounded-lg outline-none focus:ring-2 focus:ring-white/20"
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value)}
                   >
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="ONLINE">Online Payment</option>
                   </select>
                </div>

                <div className="space-y-1.5">
                   <label className="text-[10px] font-bold text-indigo-200 uppercase tracking-widest">Reference No.</label>
                   <input
                    type="text"
                    className="w-full bg-indigo-500 text-white px-4 py-2.5 rounded-lg placeholder-indigo-300 outline-none focus:ring-2 focus:ring-white/20"
                    placeholder="Transaction ID / Check No."
                    value={paymentRef}
                    onChange={e => setPaymentRef(e.target.value)}
                   />
                </div>

                <button
                  onClick={() => paymentMutation.mutate()}
                  disabled={!paymentAmount || paymentMutation.isPending}
                  className="w-full py-3 bg-white text-indigo-600 rounded-xl font-bold hover:bg-indigo-50 transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  {paymentMutation.isPending ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <Save className="w-5 h-5" />
                      Post Payment
                    </>
                  )}
                </button>
              </div>
           </section>

           <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Quick Summary</h3>
              <div className="space-y-3">
                 <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500">Collected</span>
                    <span className="text-emerald-600 font-bold">{formatCents(invoice?.paidCents)}</span>
                 </div>
                 <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500">Outstanding</span>
                    <span className="text-red-600 font-bold">{formatCents(invoice?.balanceCents)}</span>
                 </div>
              </div>
           </section>
        </div>
      </div>
    </div>
  );
};

const BillingRow = ({ label, value, color }: any) => (
  <div className="flex justify-between items-center text-sm">
    <span className="text-slate-500 font-medium">{label}</span>
    <span className={`font-semibold ${color || 'text-slate-900'}`}>{value || 'AED 0.00'}</span>
  </div>
);
