import { Calendar, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { extractApiErrorMessage } from '../api/client';
import { EventMutationPayload, eventsApi } from '../api/events.api';
import { EventItem } from '../types';
import { toDateTimeLocalValue } from '../utils/formatters';
import { AlertBanner } from './AlertBanner';

interface EventFormModalProps {
  isOpen: boolean;
  initialEvent: EventItem | null;
  onClose: () => void;
  onSaved: (event: EventItem, mode: 'create' | 'edit') => void;
}

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export const EventFormModal: React.FC<EventFormModalProps> = ({
  isOpen,
  initialEvent,
  onClose,
  onSaved,
}) => {
  const isEditing = initialEvent !== null;

  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('0');
  const [seatsAvailable, setSeatsAvailable] = useState('50');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setIsSubmitting(false);

    if (initialEvent) {
      setEventCode(initialEvent.eventCode);
      setName(initialEvent.name);
      setVenue(initialEvent.venue);
      setCategory(initialEvent.category);
      setDateTime(toDateTimeLocalValue(initialEvent.dateTime));
      setTicketPrice(String(initialEvent.ticketPrice));
      setSeatsAvailable(String(initialEvent.seatsAvailable));
    } else {
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      nextWeek.setHours(19, 0, 0, 0);
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('concert');
      setDateTime(toDateTimeLocalValue(nextWeek.toISOString()));
      setTicketPrice('50');
      setSeatsAvailable('100');
    }
  }, [isOpen, initialEvent]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!eventCode.trim() || !name.trim() || !venue.trim() || !category.trim()) {
      setError('Event code, name, venue, and category are all required.');
      return;
    }

    const parsedDate = new Date(dateTime);
    if (!dateTime || Number.isNaN(parsedDate.getTime())) {
      setError('Please provide a valid date and time.');
      return;
    }

    const parsedPrice = Number(ticketPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Ticket price must be a non-negative number.');
      return;
    }

    const parsedSeats = Number(seatsAvailable);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setError('Seats available must be a non-negative whole number.');
      return;
    }

    const payload: EventMutationPayload = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category: category.trim(),
      dateTime: parsedDate.toISOString(),
      ticketPrice: parsedPrice,
      seatsAvailable: parsedSeats,
    };

    setIsSubmitting(true);
    try {
      const saved = isEditing
        ? await eventsApi.updateEvent(initialEvent.id, payload)
        : await eventsApi.createEvent(payload);
      onSaved(saved, isEditing ? 'edit' : 'create');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to save event. Please check your inputs.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-500/15';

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
        aria-labelledby="event-form-modal-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Calendar className="h-4 w-4" />
            </span>
            <h2 id="event-form-modal-title" className="text-xl font-bold text-slate-900">
              {isEditing ? 'Edit Event' : 'Create New Event'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close event form"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-code" className="mb-1 block text-xs font-medium text-slate-700">
                Event Code
              </label>
              <input
                id="event-code"
                type="text"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                placeholder="EVT-101"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="event-category"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="event-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
                {!CATEGORIES.includes(category) && <option value={category}>{category}</option>}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="event-name" className="mb-1 block text-xs font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="event-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Summer Rock Festival"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="event-venue" className="mb-1 block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="event-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Madison Square Garden"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="event-datetime"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Date & Time
            </label>
            <input
              id="event-datetime"
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-price" className="mb-1 block text-xs font-medium text-slate-700">
                Ticket Price ($)
              </label>
              <input
                id="event-price"
                type="number"
                min="0"
                step="0.01"
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="event-seats" className="mb-1 block text-xs font-medium text-slate-700">
                Seats Available
              </label>
              <input
                id="event-seats"
                type="number"
                min="0"
                step="1"
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
