export const formatCents = (cents: number, currency = 'AED') => {
  return `${currency} ${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDate = (date: string | Date) => {
  return new Date(date).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const getStatusColor = (status: string) => {
  switch (status) {
    case 'CREATED':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'DOCUMENT_UPLOADED':
    case 'DOCUMENT_VERIFIED':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'CLEARED':
      return 'bg-cyan-50 text-cyan-700 border-cyan-200';
    case 'READY_FOR_DISPATCH':
    case 'DISPATCHED':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'IN_TRANSIT':
      return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'DELIVERED':
      return 'bg-green-50 text-green-700 border-green-200';
    case 'RETURN_PENDING':
    case 'RETURN_IN_TRANSIT':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'RETURNED':
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case 'INVOICED':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'CLOSED':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'CANCELLED':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-gray-50 text-gray-700 border-gray-200';
  }
};
