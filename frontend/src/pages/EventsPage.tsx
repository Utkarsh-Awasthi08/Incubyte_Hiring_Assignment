import { CalendarX2, Sparkles } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { extractApiErrorMessage } from '../api/client';
import { eventsApi } from '../api/events.api';
import { AlertBanner } from '../components/AlertBanner';
import { EventCard } from '../components/EventCard';
import { Navbar } from '../components/Navbar';
import { SearchFilterBar } from '../components/SearchFilterBar';
import { EventItem, EventSearchParams } from '../types';

export const EventsPage: React.FC = () => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isFiltered, setIsFiltered] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<string | null>(null);

  const loadUpcomingEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await eventsApi.getUpcoming();
      setEvents(data);
      setIsFiltered(false);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load upcoming events.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUpcomingEvents();
  }, [loadUpcomingEvents]);

  const handleSearch = async (params: EventSearchParams) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await eventsApi.search(params);
      setEvents(data);
      setIsFiltered(true);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to search events.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleBookClick = (event: EventItem) => {
    setSelectedNotice(
      `Selected "${event.name}" (${event.eventCode}) — ticket booking modal will be wired in Phase 5.`
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Live Event Discovery
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Upcoming Events
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse concerts, conferences, sports, and theatre shows near you.
            </p>
          </div>

          {!isLoading && (
            <div className="inline-flex items-center self-start rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs sm:self-auto">
              {events.length} {events.length === 1 ? 'event' : 'events'}{' '}
              {isFiltered ? 'matching filters' : 'available'}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <SearchFilterBar
            onSearch={handleSearch}
            onReset={loadUpcomingEvents}
            isLoading={isLoading}
          />

          {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

          {selectedNotice && (
            <AlertBanner
              variant="info"
              message={selectedNotice}
              onDismiss={() => setSelectedNotice(null)}
            />
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
                >
                  <div className="mb-4 flex justify-between">
                    <div className="h-5 w-20 rounded bg-slate-200" />
                    <div className="h-5 w-20 rounded-full bg-slate-200" />
                  </div>
                  <div className="h-6 w-3/4 rounded bg-slate-200" />
                  <div className="mt-5 space-y-3">
                    <div className="h-4 w-2/3 rounded bg-slate-100" />
                    <div className="h-4 w-1/2 rounded bg-slate-100" />
                    <div className="h-4 w-1/3 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <CalendarX2 className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">No events found</h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                {isFiltered
                  ? 'No events matched your search filters. Try adjusting or resetting your filter criteria.'
                  : 'There are currently no upcoming events scheduled. Check back soon or add events from the Admin Panel.'}
              </p>
              {isFiltered && (
                <button
                  type="button"
                  onClick={loadUpcomingEvents}
                  className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Show All Upcoming Events
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard key={event.id} event={event} onBook={handleBookClick} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
