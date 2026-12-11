import { Calendar, MapPin, Pencil, Plus, PlusCircle, ShieldCheck, Trash2, Users } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { extractApiErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import { AlertBanner } from '../components/AlertBanner';
import { EventFormModal } from '../components/EventFormModal';
import { Navbar } from '../components/Navbar';
import { useToast } from '../context/ToastContext';
import { EventItem } from '../types';
import { formatDateTime, formatPrice } from '../utils/formatters';

export const AdminPage: React.FC = () => {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [addingSeatsId, setAddingSeatsId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await eventsApi.search({});
      setEvents(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load events.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setIsFormOpen(true);
  };

  const openEditModal = (event: EventItem) => {
    setEditingEvent(event);
    setIsFormOpen(true);
  };

  const handleSaved = (savedEvent: EventItem, mode: 'create' | 'edit') => {
    setIsFormOpen(false);
    setEditingEvent(null);
    if (mode === 'create') {
      setEvents((prev) =>
        [...prev, savedEvent].sort(
          (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
        )
      );
      showToast(`Created event "${savedEvent.name}".`, 'success');
    } else {
      setEvents((prev) =>
        prev
          .map((item) => (item.id === savedEvent.id ? savedEvent : item))
          .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
      );
      showToast(`Updated event "${savedEvent.name}".`, 'success');
    }
  };

  const handleAddSeats = async (event: EventItem) => {
    const rawValue = seatInputs[event.id] ?? '10';
    const seats = Number(rawValue);
    if (!Number.isInteger(seats) || seats < 1) {
      const msg = 'Seats to add must be a whole number of at least 1.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }

    setError(null);
    setAddingSeatsId(event.id);
    try {
      const updated = await eventsApi.addSeats(event.id, seats);
      setEvents((prev) => prev.map((item) => (item.id === event.id ? updated : item)));
      showToast(`Added ${seats} seats to "${event.name}".`, 'success');
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Failed to add seats.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setAddingSeatsId(null);
    }
  };

  const handleDelete = async (event: EventItem) => {
    setError(null);
    setDeletingId(event.id);
    try {
      await eventsApi.deleteEvent(event.id);
      setEvents((prev) => prev.filter((item) => item.id !== event.id));
      setConfirmDeleteId(null);
      showToast(`Deleted event "${event.name}".`, 'success');
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Failed to delete event.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Workspace
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Admin Panel
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, edit, delete events, and top up available seat inventory.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            Create Event
          </button>
        </div>

        <div className="space-y-4">
          {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

          {isLoading ? (
            <div className="space-y-3" aria-busy="true">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
                />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <h2 className="text-lg font-bold text-slate-900">No events created yet</h2>
              <p className="mt-1 text-sm text-slate-500">
                Get started by creating your first event.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <PlusCircle className="h-4 w-4" />
                Create Event
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {events.map((event) => {
                const seatValue = seatInputs[event.id] ?? '10';
                const isConfirmingDelete = confirmDeleteId === event.id;

                return (
                  <article
                    key={event.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                            {event.eventCode}
                          </span>
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                            {event.category}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {formatPrice(event.ticketPrice)}
                          </span>
                        </div>

                        <h2 className="text-lg font-bold text-slate-900">{event.name}</h2>

                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-4 w-4 text-slate-400" />
                            {event.venue}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Calendar className="h-4 w-4 text-slate-400" />
                            {formatDateTime(event.dateTime)}
                          </span>
                          <span className="flex items-center gap-1.5 font-semibold text-emerald-700">
                            <Users className="h-4 w-4 text-emerald-600" />
                            {event.seatsAvailable} seats available
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 lg:border-t-0 lg:pt-0">
                        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={seatValue}
                            onChange={(e) =>
                              setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                            }
                            aria-label={`Seats to add for ${event.name}`}
                            className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={addingSeatsId === event.id}
                            onClick={() => handleAddSeats(event)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {addingSeatsId === event.id ? 'Adding...' : 'Add Seats'}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => openEditModal(event)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === event.id}
                              onClick={() => handleDelete(event)}
                              className="rounded-xl bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                            >
                              {deletingId === event.id ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === event.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(event.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </button>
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

      <EventFormModal
        isOpen={isFormOpen}
        initialEvent={editingEvent}
        onClose={() => {
          setIsFormOpen(false);
          setEditingEvent(null);
        }}
        onSaved={handleSaved}
      />
    </div>
  );
};
