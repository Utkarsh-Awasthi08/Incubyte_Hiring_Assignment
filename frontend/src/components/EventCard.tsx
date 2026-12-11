import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import React from 'react';
import { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  onBook?: (event: EventItem) => void;
}

const categoryBadgeStyles: Record<string, string> = {
  concert: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  conference: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  sports: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  theatre: 'bg-amber-50 text-amber-700 ring-amber-600/20',
};

const formatDateTime = (isoDate: string): string => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
};

const formatPrice = (price: number): string => {
  if (price === 0) return 'Free';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(price);
};

export const EventCard: React.FC<EventCardProps> = ({ event, onBook }) => {
  const isEventStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isBookDisabled = isEventStarted || isSoldOut;

  const buttonLabel = isEventStarted
    ? 'Event Started'
    : isSoldOut
      ? 'Sold Out'
      : 'Book';

  const categoryClass =
    categoryBadgeStyles[event.category.toLowerCase()] ??
    'bg-slate-100 text-slate-700 ring-slate-600/20';

  const seatsBadgeClass = isSoldOut
    ? 'text-rose-700 bg-rose-50'
    : event.seatsAvailable <= 10
      ? 'text-amber-700 bg-amber-50'
      : 'text-emerald-700 bg-emerald-50';

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
            {event.eventCode}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${categoryClass}`}
          >
            {event.category}
          </span>
        </div>

        <h3 className="text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700 transition-colors">
          {event.name}
        </h3>

        <div className="mt-4 space-y-2.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${seatsBadgeClass}`}>
              {isSoldOut ? '0 seats available' : `${event.seatsAvailable} seats available`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Price</p>
          <p className="text-xl font-extrabold text-slate-900">{formatPrice(event.ticketPrice)}</p>
        </div>

        <button
          type="button"
          disabled={isBookDisabled}
          onClick={() => onBook?.(event)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            isBookDisabled
              ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-500'
              : 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98]'
          }`}
        >
          <Ticket className="h-4 w-4" />
          {buttonLabel}
        </button>
      </div>
    </article>
  );
};
