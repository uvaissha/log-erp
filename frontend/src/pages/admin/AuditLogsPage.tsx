import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { 
  History, Search, Filter, 
  ChevronDown, ChevronUp, User, 
  Database, Activity, Loader2 
} from 'lucide-react';

export const AuditLogsPage = () => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filter, setFilter] = useState({
    entityType: '',
    action: '',
  });

  const { data: logs, isLoading } = useQuery({
    queryKey: ['audit-logs', filter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filter.entityType) params.append('entityType', filter.entityType);
      if (filter.action) params.append('action', filter.action);
      const response = await api.get(`/admin/audit?${params.toString()}`);
      return response.data;
    },
  });

  if (isLoading) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">System Audit Logs</h1>
        <p className="text-slate-500">Track all administrative and operational actions across the platform</p>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-4 items-center">
        <div className="flex-1 min-w-[200px] relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <select
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 appearance-none bg-white text-sm"
            value={filter.entityType}
            onChange={e => setFilter({ ...filter, entityType: e.target.value })}
          >
            <option value="">All Entities</option>
            <option value="Job">Jobs</option>
            <option value="Invoice">Invoices</option>
            <option value="TransportJob">Transport</option>
            <option value="User">Users</option>
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <input
            type="text"
            placeholder="Search by action (e.g. STATUS_CHANGED)"
            className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
            value={filter.action}
            onChange={e => setFilter({ ...filter, action: e.target.value })}
          />
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider w-10"></th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Timestamp</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">User</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Entity</th>
              <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs?.map((log: any) => (
              <React.Fragment key={log.id}>
                <tr 
                  className={`hover:bg-slate-50 transition-colors cursor-pointer ${expandedId === log.id ? 'bg-indigo-50/30' : ''}`}
                  onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                >
                  <td className="px-6 py-4">
                    {expandedId === log.id ? <ChevronUp className="w-4 h-4 text-indigo-500" /> : <ChevronDown className="w-4 h-4 text-slate-300" />}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600 font-medium">
                    {formatDate(log.createdAt)}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center">
                        <User className="w-3 h-3 text-slate-500" />
                      </div>
                      <span className="text-sm font-bold text-slate-900">{log.user?.firstName || 'System'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-tight">{log.entityType}</span>
                      <span className="text-[10px] text-slate-400 font-mono bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">
                        {log.entityId.split('-')[0]}...
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] font-bold">
                      {log.action}
                    </span>
                  </td>
                </tr>
                {expandedId === log.id && (
                  <tr>
                    <td colSpan={5} className="px-16 py-6 bg-slate-50/50">
                      <div className="grid grid-cols-2 gap-8">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Previous State</p>
                          <pre className="text-[11px] font-mono bg-white p-4 rounded-xl border border-slate-200 overflow-x-auto text-red-600">
                            {JSON.stringify(log.oldValue || {}, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">New State</p>
                          <pre className="text-[11px] font-mono bg-white p-4 rounded-xl border border-slate-200 overflow-x-auto text-emerald-600">
                            {JSON.stringify(log.newValue || {}, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </td>
                </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
        {logs?.length === 0 && (
          <div className="py-20 text-center text-slate-400">
            <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p>No audit logs matching your criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
};
