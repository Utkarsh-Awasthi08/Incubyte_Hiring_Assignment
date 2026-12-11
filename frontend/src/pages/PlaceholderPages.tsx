import { ShieldCheck, Ticket } from 'lucide-react';
import React from 'react';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';

export const MyBookingsPlaceholderPage: React.FC = () => (
  <div className="min-h-screen bg-slate-50">
    <Navbar />
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Ticket className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
        <p className="mt-2 text-sm text-slate-600">
          Booking history and ticket cancellations will be implemented in Phase 5.
        </p>
        <Link
          to="/events"
          className="mt-6 inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back to Upcoming Events
        </Link>
      </div>
    </main>
  </div>
);

export const AdminPlaceholderPage: React.FC = () => (
  <div className="min-h-screen bg-slate-50">
    <Navbar />
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Panel</h1>
        <p className="mt-2 text-sm text-slate-600">
          Event creation, editing, deletion, and seat management tools will be implemented in Phase 5.
        </p>
        <Link
          to="/events"
          className="mt-6 inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back to Upcoming Events
        </Link>
      </div>
    </main>
  </div>
);
