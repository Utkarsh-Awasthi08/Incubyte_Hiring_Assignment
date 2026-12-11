import { Calendar, MapPin, Minus, Plus, Ticket, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { bookingsApi } from '../api/bookings.api';
import { extractApiErrorMessage } from '../api/client';
import { BookingItem, EventItem } from '../types';
import { formatDateTime, formatPrice } from '../utils/formatters';
import { AlertBanner } from './AlertBanner';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onSuccess: (booking: BookingItem) => void;
  onError?: (message: string) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  event,
  onClose,
  onSuccess,
  onError,
}) => {
  const [ticketsInput, setTicketsInput] = useState<string>('1');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setTicketsInput('1');
    setError(null);
    setIsSubmitting(false);
  }, [event]);

  useEffect(() => {
    if (!event) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, isSubmitting, onClose]);

  if (!event) return null;

  const parsedCount = Number(ticketsInput);
  const isValidCount =
    Number.isInteger(parsedCount) && parsedCount >= 1 && parsedCount <= event.seatsAvailable;
  const effectiveCount = isValidCount ? parsedCount : 0;
  const totalPrice = Math.round(event.ticketPrice * effectiveCount * 100) / 100;

  const adjustCount = (delta: number) => {
    setError(null);
    const current = Number.isInteger(parsedCount) && parsedCount >= 1 ? parsedCount : 1;
    const next = Math.min(event.seatsAvailable, Math.max(1, current + delta));
    setTicketsInput(String(next));
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(parsedCount) || parsedCount < 1) {
      setError('Please select at least 1 whole ticket.');
      return;
    }

    if (parsedCount > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seat(s) available.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const booking = await bookingsApi.bookTickets(event.id, parsedCount);
      onSuccess(booking);
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Unable to complete booking. Please try again.');
      setError(msg);
      onError?.(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {event.eventCode}
            </span>
            <h2
              id="booking-modal-title"
              className="mt-1.5 text-xl font-bold tracking-tight text-slate-900"
            >
              Book Tickets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close booking modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-50 p-4">
          <h3 className="font-bold text-slate-900">{event.name}</h3>
          <div className="mt-2 space-y-1.5 text-xs text-slate-600">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {event.venue}
            </p>
            <p className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDateTime(event.dateTime)}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200/80 pt-2.5 text-xs">
            <span className="text-slate-600">
              Price per ticket:{' '}
              <strong className="text-slate-900">{formatPrice(event.ticketPrice)}</strong>
            </span>
            <span className="font-semibold text-emerald-700">
              {event.seatsAvailable} seats left
            </span>
          </div>
        </div>

        <form onSubmit={handleConfirm} noValidate className="mt-5 space-y-4">
          {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

          <div>
            <label
              htmlFor="booking-ticket-count"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Number of tickets
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => adjustCount(-1)}
                disabled={isSubmitting || parsedCount <= 1}
                aria-label="Decrease tickets"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>

              <input
                id="booking-ticket-count"
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                value={ticketsInput}
                onChange={(e) => {
                  setError(null);
                  setTicketsInput(e.target.value);
                }}
                aria-label="Number of tickets"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-center text-base font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-500/15"
              />

              <button
                type="button"
                onClick={() => adjustCount(1)}
                disabled={isSubmitting || parsedCount >= event.seatsAvailable}
                aria-label="Increase tickets"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
            <div>
              <p className="text-xs font-medium text-indigo-700">Total Price</p>
              <p className="text-xs text-indigo-600/80">
                {effectiveCount} {effectiveCount === 1 ? 'ticket' : 'tickets'} ×{' '}
                {formatPrice(event.ticketPrice)}
              </p>
            </div>
            <p className="text-2xl font-extrabold text-indigo-950" data-testid="booking-total-price">
              {event.ticketPrice === 0 ? 'Free' : formatPrice(totalPrice)}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <Ticket className="h-4 w-4" />
              {isSubmitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
