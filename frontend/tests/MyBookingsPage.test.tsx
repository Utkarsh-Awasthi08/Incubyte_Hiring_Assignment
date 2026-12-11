import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../src/api/bookings.api';
import { setStoredAuth } from '../src/api/client';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import { BookingItem, User } from '../src/types';

vi.mock('../src/api/bookings.api', () => ({
  bookingsApi: {
    getMyBookings: vi.fn(),
    cancelBooking: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const mockBookings: BookingItem[] = [
  {
    id: 'bk-upcoming',
    userId: 'user-1',
    eventId: 'evt-1',
    tickets: 2,
    totalPrice: 150,
    bookedAt: new Date().toISOString(),
    status: 'CONFIRMED',
    event: {
      id: 'evt-1',
      eventCode: 'EVT-101',
      name: 'Upcoming Jazz Night',
      venue: 'Symphony Hall',
      category: 'concert',
      dateTime: futureDate,
      ticketPrice: 75,
      seatsAvailable: 40,
      createdAt: new Date().toISOString(),
    },
  },
  {
    id: 'bk-started',
    userId: 'user-1',
    eventId: 'evt-2',
    tickets: 1,
    totalPrice: 60,
    bookedAt: pastDate,
    status: 'CONFIRMED',
    event: {
      id: 'evt-2',
      eventCode: 'EVT-102',
      name: 'Past Theatre Play',
      venue: 'Grand Lyric',
      category: 'theatre',
      dateTime: pastDate,
      ticketPrice: 60,
      seatsAvailable: 10,
      createdAt: pastDate,
    },
  },
  {
    id: 'bk-cancelled',
    userId: 'user-1',
    eventId: 'evt-3',
    tickets: 3,
    totalPrice: 90,
    bookedAt: new Date().toISOString(),
    status: 'CANCELLED',
    event: {
      id: 'evt-3',
      eventCode: 'EVT-103',
      name: 'Cancelled Expo Ticket',
      venue: 'Tech Hub',
      category: 'conference',
      dateTime: futureDate,
      ticketPrice: 30,
      seatsAvailable: 50,
      createdAt: new Date().toISOString(),
    },
  },
];

const renderMyBookings = () => {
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
        <MemoryRouter initialEntries={['/bookings']}>
          <Routes>
            <Route path="/bookings" element={<MyBookingsPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
};

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('shows Cancel button ONLY for CONFIRMED upcoming bookings and cancels cleanly', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.getMyBookings).mockResolvedValue(mockBookings);
    vi.mocked(bookingsApi.cancelBooking).mockResolvedValue({
      ...mockBookings[0],
      status: 'CANCELLED',
    });

    renderMyBookings();

    await screen.findByText('Upcoming Jazz Night');
    expect(screen.getByText('Past Theatre Play')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Expo Ticket')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /^cancel$/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    await waitFor(() => {
      expect(bookingsApi.cancelBooking).toHaveBeenCalledWith('bk-upcoming');
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/booking cancelled/i);
    expect(screen.queryByRole('button', { name: /^cancel$/i })).not.toBeInTheDocument();
  });
});
