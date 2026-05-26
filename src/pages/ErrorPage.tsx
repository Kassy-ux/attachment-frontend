import { AlertTriangle } from 'lucide-react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';

const getRouteErrorMessage = (error: unknown) => {
  if (isRouteErrorResponse(error)) {
    return error.statusText || error.data || 'The page could not be loaded.';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Something went wrong.';
};

export default function ErrorPage() {
  const error = useRouteError();

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-lg rounded-xl border border-slate-100 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <AlertTriangle size={24} />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-slate-500">{getRouteErrorMessage(error)}</p>
        <Link to="/student/dashboard" className="btn-primary mt-5">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
