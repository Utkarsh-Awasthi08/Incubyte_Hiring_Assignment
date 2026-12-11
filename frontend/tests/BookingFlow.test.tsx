import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../src/api/bookings.api';
import { setStoredAuth } from '../src/api/client';
import { eventsApi } from '../src/api/events.api';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import { EventsPage } from '../src/pages/EventsPage';
import { BookingItem, EventItem, User } from '../src/types';

vi.mock('../src/api/events.api', () => ({
  eventsApi: {
    getUpcoming: vi.fn(),
    search: vi.fn(),
  },
}));

vi.mock('../src/api/bookings.api', () => ({
  bookingsApi: {
    bookTickets: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

const baseEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CONC-101',
  name: 'Midnight Neon Symphony',
  venue: 'Beacon Grand Arena',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 75,
  seatsAvailable: 10,
  createdAt: new Date().toISOString(),
};

const renderEventsWithProviders = () => {
  const user: User = {
    id: 'user-1',
    name: 'Alex Rivera',
    email: 'alex@stagepass.com',
    role: 'USER',
    createdAt: new Date().toISOString(),
  };
  setStoredAuth('jwt-token', user);

  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={['/events']}>
          <Routes>
            <Route path="/events" element={<EventsPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
};

describe('Booking Modal Flow on EventsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('opens BookingModal, updates live total price, books tickets, and refreshes event seats', async () => {
    const user = userEvent.setup();
    const updatedEvent: EventItem = { ...baseEvent, seatsAvailable: 7 };

    vi.mocked(eventsApi.getUpcoming)
      .mockResolvedValueOnce([baseEvent])
      .mockResolvedValueOnce([updatedEvent]);

    const bookingResult: BookingItem = {
      id: 'bk-1',
      userId: 'user-1',
      eventId: 'evt-1',
      tickets: 3,
      totalPrice: 225,
      bookedAt: new Date().toISOString(),
      status: 'CONFIRMED',
      event: updatedEvent,
    };
    vi.mocked(bookingsApi.bookTickets).mockResolvedValue(bookingResult);

    renderEventsWithProviders();

    await screen.findByText('Midnight Neon Symphony');
    expect(screen.getByText('10 seats available')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^book$/i }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('booking-total-price')).toHaveTextContent('$75.00');

    const increaseBtn = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(increaseBtn);
    await user.click(increaseBtn);

    expect(screen.getByTestId('booking-total-price')).toHaveTextContent('$225.00');

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookingsApi.bookTickets).toHaveBeenCalledWith('evt-1', 3);
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/booking confirmed/i);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('7 seats available')).toBeInTheDocument();
  });

  it('shows inline error banner when booking API fails', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.getUpcoming).mockResolvedValue([baseEvent]);
    vi.mocked(bookingsApi.bookTickets).mockRejectedValue(new Error('Only 1 seat(s) available'));

    renderEventsWithProviders();
    await screen.findByText('Midnight Neon Symphony');

    await user.click(screen.getByRole('button', { name: /^book$/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((el) => /only 1 seat/i.test(el.textContent ?? ''))).toBe(true);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
