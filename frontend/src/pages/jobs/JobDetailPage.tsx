import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../lib/api';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate, formatCents } from '../../lib/utils';
import { 
  ArrowLeft, FileText, Truck, Shield, Clock, 
  Download, Upload, CheckCircle2, AlertCircle,
  Loader2, MoreVertical, MapPin, Calendar, 
  Package, DollarSign, History
} from 'lucide-react';

export const JobDetailPage = () => {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');
  const [uploading, setUploading] = useState(false);

  const { data: job, isLoading, isError } = useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      const response = await api.get(`/jobs/${jobId}`);
      return response.data;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      return api.post(`/jobs/${jobId}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      setUploading(false);
    },
    onError: () => setUploading(false),
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const docType = prompt('Enter document type (BILL_OF_LADING, COMMERCIAL_INVOICE, PACKING_LIST, CUSTOMS_DECLARATION, CERTIFICATE_OF_ORIGIN, OTHER):');
    if (!docType) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', docType);

    setUploading(true);
    uploadMutation.mutate(formData);
  };

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      <p className="text-slate-500">Loading job details...</p>
    </div>
  );

  if (isError || !job) return (
    <div className="py-20 text-center">
      <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
      <h2 className="text-xl font-bold text-slate-900">Job not found</h2>
      <p className="text-slate-500 mb-6">The job you are looking for does not exist or has been deleted.</p>
      <button onClick={() => navigate('/jobs')} className="text-indigo-600 hover:underline">Back to Jobs</button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/jobs')} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-bold text-slate-900">{job.jobNumber}</h1>
              <StatusBadge status={job.status} />
            </div>
            <p className="text-slate-500 text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Created on {formatDate(job.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/jobs/${jobId}/timeline`}
            className="inline-flex items-center px-4 py-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium"
          >
            <History className="w-4 h-4 mr-2" />
            View Timeline
          </Link>
          <button className="p-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto no-scrollbar">
        {['overview', 'documents', 'clearing', 'transport', 'finance'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap capitalize ${
              activeTab === tab 
                ? 'border-indigo-600 text-indigo-600' 
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Shipment Info */}
              <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-slate-50 pb-4">
                  <div className="flex items-center gap-2 text-slate-900 font-semibold">
                    <Package className="w-5 h-5 text-indigo-600" />
                    <h2>Shipment Details</h2>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
                  <InfoRow label="Customer" value={job.shipment?.customerName} />
                  <InfoRow label="B/L Number" value={job.shipment?.blNumber} />
                  <InfoRow label="Origin" value={job.shipment?.originPort} icon={<MapPin className="w-3 h-3" />} />
                  <InfoRow label="Destination" value={job.shipment?.destinationPort} icon={<MapPin className="w-3 h-3" />} />
                  <InfoRow label="Vessel" value={job.shipment?.vesselName} />
                  <InfoRow label="ETA" value={job.shipment?.arrivalDate ? formatDate(job.shipment.arrivalDate) : 'N/A'} />
                </div>
              </section>

              {/* Containers */}
              <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-semibold border-b border-slate-50 pb-4">
                  <Truck className="w-5 h-5 text-indigo-600" />
                  <h2>Containers</h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {job.jobContainers?.map((jc: any) => (
                    <div key={jc.id} className="py-4 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                          <Package className="w-5 h-5 text-slate-600" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{jc.container?.containerNumber}</p>
                          <p className="text-xs text-slate-500">{jc.container?.size} {jc.container?.type}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Return Deadline</p>
                        <p className="text-sm font-medium text-slate-700">
                          {jc.returnDeadline ? formatDate(jc.returnDeadline) : 'N/A'}
                        </p>
                      </div>
                    </div>
                  ))}
                  {(!job.jobContainers || job.jobContainers.length === 0) && (
                    <p className="py-4 text-slate-500 text-sm">No containers assigned.</p>
                  )}
                </div>
              </section>
            </>
          )}

          {activeTab === 'documents' && (
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-slate-50 pb-4">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <FileText className="w-5 h-5 text-indigo-600" />
                  <h2>Documents</h2>
                </div>
                <label className="cursor-pointer inline-flex items-center px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors text-sm font-medium">
                  <Upload className="w-4 h-4 mr-2" />
                  Upload
                  <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                </label>
              </div>

              {uploading && (
                <div className="bg-indigo-50 p-4 rounded-xl flex items-center gap-3 animate-pulse">
                  <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
                  <p className="text-indigo-700 text-sm font-medium">Uploading document...</p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {job.documents?.map((doc: any) => (
                  <div key={doc.id} className="p-4 border border-slate-100 rounded-xl flex items-start justify-between hover:border-indigo-100 hover:bg-indigo-50/10 transition-colors group">
                    <div className="flex gap-3">
                      <div className="p-2 bg-slate-50 rounded-lg text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 truncate max-w-[150px]">
                          {doc.type.replace(/_/g, ' ')}
                        </p>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          {doc.isVerified ? (
                            <><CheckCircle2 className="w-3 h-3 text-green-500" /> Verified</>
                          ) : (
                            <><Clock className="w-3 h-3 text-amber-500" /> Pending Verification</>
                          )}
                        </p>
                      </div>
                    </div>
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                ))}
                {(!job.documents || job.documents.length === 0) && (
                  <p className="col-span-2 py-10 text-center text-slate-400 text-sm bg-slate-50 rounded-xl border-2 border-dashed border-slate-100">
                    No documents uploaded yet.
                  </p>
                )}
              </div>
            </section>
          )}

          {activeTab === 'clearing' && (
             <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                <div className="flex items-center gap-2 text-slate-900 font-semibold border-b border-slate-50 pb-4">
                  <Shield className="w-5 h-5 text-indigo-600" />
                  <h2>Clearing Status</h2>
                </div>
                {job.clearingDetail ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InfoRow label="Customs Duty" value={formatCents(job.clearingDetail.customsDutyCents)} />
                    <InfoRow label="Port Charges" value={formatCents(job.clearingDetail.portChargesCents)} />
                    <InfoRow label="Agent Fees" value={formatCents(job.clearingDetail.agentFeesCents)} />
                    <InfoRow label="Total Charges" value={formatCents(
                      job.clearingDetail.customsDutyCents + 
                      job.clearingDetail.portChargesCents + 
                      job.clearingDetail.agentFeesCents +
                      job.clearingDetail.inspectionFeesCents +
                      job.clearingDetail.otherChargesCents
                    )} isBold />
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Clearing has not started yet.</p>
                )}
             </section>
          )}

          {activeTab === 'transport' && (
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
               <div className="flex items-center gap-2 text-slate-900 font-semibold border-b border-slate-50 pb-4">
                  <Truck className="w-5 h-5 text-indigo-600" />
                  <h2>Transport Operations</h2>
                </div>
                <div className="space-y-4">
                  {job.transportJobs?.map((tj: any) => (
                    <div key={tj.id} className="p-4 border border-slate-100 rounded-xl bg-slate-50/50">
                      <div className="flex justify-between items-start mb-3">
                        <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded text-[10px] font-bold uppercase tracking-wider">
                          {tj.type}
                        </span>
                        <StatusBadge status={tj.status} />
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-tight">Driver</p>
                          <p className="text-slate-700">{tj.driver ? `${tj.driver.firstName} ${tj.driver.lastName}` : 'Unassigned'}</p>
                        </div>
                        <div>
                          <p className="text-slate-400 text-[10px] uppercase font-bold tracking-tight">Vehicle</p>
                          <p className="text-slate-700">{tj.vehicle ? tj.vehicle.plateNumber : 'Unassigned'}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {(!job.transportJobs || job.transportJobs.length === 0) && (
                    <p className="text-slate-500 italic">No transport jobs scheduled.</p>
                  )}
                </div>
            </section>
          )}

          {activeTab === 'finance' && (
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                <div className="flex items-center gap-2 text-slate-900 font-semibold border-b border-slate-50 pb-4">
                  <DollarSign className="w-5 h-5 text-indigo-600" />
                  <h2>Billing & Invoice</h2>
                </div>
                {job.invoice ? (
                  <div className="space-y-6">
                    <div className="flex justify-between items-center p-4 bg-indigo-50/50 rounded-xl border border-indigo-100">
                      <div>
                        <p className="text-xs text-indigo-600 font-semibold uppercase tracking-wider">Invoice No.</p>
                        <p className="text-lg font-bold text-slate-900">{job.invoice.invoiceNumber}</p>
                      </div>
                      <div className="text-right">
                        <StatusBadge status={job.invoice.status} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <InfoRow label="Total Amount" value={formatCents(job.invoice.totalCents)} isBold />
                      <InfoRow label="Balance Due" value={formatCents(job.invoice.balanceCents)} color="text-red-600" />
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 italic">No invoice generated yet.</p>
                )}
            </section>
          )}
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Quick Actions</h3>
            <div className="grid gap-2">
              <ActionButton label="Edit Job Details" icon={<FileText className="w-4 h-4" />} />
              <ActionButton label="Share Tracking" icon={<Download className="w-4 h-4" />} />
              <ActionButton label="Download BL" icon={<FileText className="w-4 h-4" />} variant="outline" />
            </div>
          </section>

          <section className="bg-indigo-600 p-6 rounded-2xl shadow-lg shadow-indigo-200 text-white space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider opacity-80">Next Required Step</h3>
            {job.status === 'CREATED' && (
              <p className="font-medium">Upload all required documents to start clearing.</p>
            )}
            {job.status === 'PENDING_CLEARANCE' && (
              <p className="font-medium">Move job to Under Clearance and verify documents.</p>
            )}
            {job.status === 'DELIVERED' && (
              <p className="font-medium">Initiate container return tracking.</p>
            )}
            <button className="w-full py-2 bg-white text-indigo-600 rounded-lg text-sm font-bold hover:bg-indigo-50 transition-colors">
              Go to Module
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};

const InfoRow = ({ label, value, icon, isBold, color }: any) => (
  <div className="space-y-1">
    <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">{label}</p>
    <div className={`flex items-center gap-2 ${isBold ? 'text-lg font-bold' : 'text-slate-700 font-medium'} ${color}`}>
      {icon}
      {value || 'N/A'}
    </div>
  </div>
);

const ActionButton = ({ label, icon, variant = 'primary' }: any) => (
  <button className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
    variant === 'primary' 
      ? 'bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-600' 
      : 'border border-slate-200 text-slate-600 hover:border-indigo-200 hover:text-indigo-600'
  }`}>
    {icon}
    {label}
  </button>
);
