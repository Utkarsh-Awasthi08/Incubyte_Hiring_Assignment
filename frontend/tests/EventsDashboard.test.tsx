import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setStoredAuth } from '../src/api/client';
import { eventsApi } from '../src/api/events.api';
import { AuthProvider } from '../src/context/AuthContext';
import { EventsPage } from '../src/pages/EventsPage';
import { EventItem, User } from '../src/types';

vi.mock('../src/api/events.api', () => ({
  eventsApi: {
    getUpcoming: vi.fn(),
    search: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const mockEvents: EventItem[] = [
  {
    id: 'e1',
    eventCode: 'EVT-001',
    name: 'Summer Rock Concert',
    venue: 'Madison Square Garden',
    category: 'concert',
    dateTime: futureDate,
    ticketPrice: 75,
    seatsAvailable: 120,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'e2',
    eventCode: 'EVT-002',
    name: 'Sold Out Tech Summit',
    venue: 'Moscone Center',
    category: 'conference',
    dateTime: futureDate,
    ticketPrice: 199,
    seatsAvailable: 0,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'e3',
    eventCode: 'EVT-003',
    name: 'Past Derby Match',
    venue: 'National Stadium',
    category: 'sports',
    dateTime: pastDate,
    ticketPrice: 50,
    seatsAvailable: 40,
    createdAt: new Date().toISOString(),
  },
];

const renderEventsPage = (role: 'USER' | 'ADMIN') => {
  const user: User = {
    id: 'u1',
    name: role === 'ADMIN' ? 'Admin Boss' : 'Regular User',
    email: 'test@example.com',
    role,
    createdAt: new Date().toISOString(),
  };
  setStoredAuth('jwt-token', user);

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route path="/events" element={<EventsPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
};

describe('Navbar & Upcoming Events Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(eventsApi.getUpcoming).mockResolvedValue(mockEvents);
    vi.mocked(eventsApi.search).mockResolvedValue([mockEvents[0]]);
  });

  it('hides Admin Panel link for regular USER and shows it for ADMIN', async () => {
    const { unmount } = renderEventsPage('USER');
    await screen.findByText('Summer Rock Concert');

    expect(screen.getByRole('link', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin panel/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();

    unmount();
    renderEventsPage('ADMIN');
    await screen.findByText('Summer Rock Concert');
    expect(screen.getByRole('link', { name: /admin panel/i })).toBeInTheDocument();
  });

  it('disables Book button with Sold Out or Event Started labels appropriately', async () => {
    renderEventsPage('USER');

    await screen.findByText('Summer Rock Concert');

    const activeBookBtn = screen.getByRole('button', { name: /^book$/i });
    expect(activeBookBtn).toBeEnabled();

    const soldOutBtn = screen.getByRole('button', { name: /sold out/i });
    expect(soldOutBtn).toBeDisabled();

    const startedBtn = screen.getByRole('button', { name: /event started/i });
    expect(startedBtn).toBeDisabled();
  });

  it('connects Search & Filter bar to eventsApi.search and resets cleanly', async () => {
    const user = userEvent.setup();
    renderEventsPage('USER');

    await screen.findByText('Summer Rock Concert');

    await user.type(screen.getByLabelText(/event name/i), 'Rock');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Rock',
          category: 'concert',
        })
      );
    });
    expect(screen.queryByText('Sold Out Tech Summit')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset/i }));
    await waitFor(() => {
      expect(eventsApi.getUpcoming).toHaveBeenCalledTimes(2);
    });
  });
});
