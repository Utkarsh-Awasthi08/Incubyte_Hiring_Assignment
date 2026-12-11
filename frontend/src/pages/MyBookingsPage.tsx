import { Calendar, Clock, MapPin, Ticket, XCircle } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../api/bookings.api';
import { extractApiErrorMessage } from '../api/client';
import { AlertBanner } from '../components/AlertBanner';
import { Navbar } from '../components/Navbar';
import { useToast } from '../context/ToastContext';
import { BookingItem } from '../types';
import { formatDateTime, formatPrice } from '../utils/formatters';

export const MyBookingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await bookingsApi.getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load your bookings.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancelBooking = async (bookingId: string) => {
    setCancellingId(bookingId);
    setError(null);
    try {
      const updated = await bookingsApi.cancelBooking(bookingId);
      setBookings((prev) => prev.map((item) => (item.id === bookingId ? updated : item)));
      showToast('Booking cancelled and seats returned to event availability.', 'success');
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Failed to cancel booking.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">My Bookings</h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your confirmed tickets, past bookings, and cancellations.
            </p>
          </div>
          {!isLoading && (
            <span className="inline-flex items-center self-start rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs sm:self-auto">
              {bookings.length} {bookings.length === 1 ? 'booking' : 'bookings'}
            </span>
          )}
        </div>

        <div className="space-y-4">
          {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

          {isLoading ? (
            <div className="space-y-4" aria-busy="true">
              {[1, 2].map((item) => (
                <div
                  key={item}
                  className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
                />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Ticket className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">No bookings yet</h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                You haven&apos;t booked any tickets yet. Explore upcoming events to reserve seats!
              </p>
              <Link
                to="/events"
                className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Browse Upcoming Events
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((booking) => {
                const isConfirmed = booking.status === 'CONFIRMED';
                const hasEventStarted =
                  new Date(booking.event.dateTime).getTime() <= Date.now();
                const canCancel = isConfirmed && !hasEventStarted;

                return (
                  <article
                    key={booking.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition hover:border-slate-300"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                            {booking.event.eventCode}
                          </span>
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                            {booking.event.category}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase ${
                              isConfirmed
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20'
                                : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20'
                            }`}
                          >
                            {booking.status}
                          </span>
                        </div>

                        <h2 className="text-lg font-bold text-slate-900">{booking.event.name}</h2>

                        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-4 w-4 text-slate-400" />
                            {booking.event.venue}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Calendar className="h-4 w-4 text-slate-400" />
                            Event: {formatDateTime(booking.event.dateTime)}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-4 w-4 text-slate-400" />
                            Booked: {formatDateTime(booking.bookedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-row items-center justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                        <div className="sm:text-right">
                          <p className="text-xs font-medium text-slate-500">
                            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                          </p>
                          <p className="text-xl font-extrabold text-slate-900">
                            {booking.totalPrice === 0 ? 'Free' : formatPrice(booking.totalPrice)}
                          </p>
                        </div>

                        {canCancel ? (
                          <button
                            type="button"
                            disabled={cancellingId === booking.id}
                            onClick={() => handleCancelBooking(booking.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                          >
                            <XCircle className="h-4 w-4" />
                            {cancellingId === booking.id ? 'Cancelling...' : 'Cancel'}
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">
                            {isConfirmed ? 'Event started' : 'Booking cancelled'}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
