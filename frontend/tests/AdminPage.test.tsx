import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setStoredAuth } from '../src/api/client';
import { eventsApi } from '../src/api/events.api';
import { ProtectedRoute } from '../src/components/ProtectedRoute';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import { AdminPage } from '../src/pages/AdminPage';
import { EventItem, User } from '../src/types';

vi.mock('../src/api/events.api', () => ({
  eventsApi: {
    search: vi.fn(),
    createEvent: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
    addSeats: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

const existingEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CONC-101',
  name: 'Original Concert',
  venue: 'City Arena',
  category: 'concert',
  dateTime: futureDate,
  ticketPrice: 80,
  seatsAvailable: 25,
  createdAt: new Date().toISOString(),
};

const renderAdminRoute = (role: 'USER' | 'ADMIN') => {
  const user: User = {
    id: 'u-1',
    name: role === 'ADMIN' ? 'Admin User' : 'Normal User',
    email: 'test@stagepass.com',
    role,
    createdAt: new Date().toISOString(),
  };
  setStoredAuth('jwt-token', user);

  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route path="/events" element={<div>Redirected Events Page</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
};

describe('AdminPage & Admin Route Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(eventsApi.search).mockResolvedValue([existingEvent]);
  });

  it('redirects non-admin USER away from /admin', async () => {
    renderAdminRoute('USER');
    expect(await screen.findByText('Redirected Events Page')).toBeInTheDocument();
  });

  it('supports adding seats, editing, deleting, and showing backend errors on create', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.addSeats).mockResolvedValue({
      ...existingEvent,
      seatsAvailable: 75,
    });
    vi.mocked(eventsApi.createEvent)
      .mockRejectedValueOnce(new Error("Event code 'CONC-101' already exists"))
      .mockResolvedValueOnce({
        ...existingEvent,
        id: 'evt-2',
        eventCode: 'CONF-202',
        name: 'New Summit',
      });
    vi.mocked(eventsApi.updateEvent).mockResolvedValue({
      ...existingEvent,
      name: 'Edited Concert',
    });
    vi.mocked(eventsApi.deleteEvent).mockResolvedValue();

    renderAdminRoute('ADMIN');
    await screen.findByText('Original Concert');

    // Add 50 seats
    const seatsInput = screen.getByLabelText(/seats to add for original concert/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '50');
    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(eventsApi.addSeats).toHaveBeenCalledWith('evt-1', 50);
    });
    expect(await screen.findByText('75 seats available')).toBeInTheDocument();

    // Create event: duplicate code error then success
    await user.click(screen.getByRole('button', { name: /create event/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/event code/i), 'CONC-101');
    await user.type(within(dialog).getByLabelText(/event name/i), 'New Summit');
    await user.type(within(dialog).getByLabelText(/^venue$/i), 'Convention Center');
    await user.click(within(dialog).getByRole('button', { name: /^create event$/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already exists/i);

    await user.clear(within(dialog).getByLabelText(/event code/i));
    await user.type(within(dialog).getByLabelText(/event code/i), 'CONF-202');
    await user.click(within(dialog).getByRole('button', { name: /^create event$/i }));

    expect(await screen.findByText('New Summit')).toBeInTheDocument();

    // Edit existing event
    const editButtons = screen.getAllByRole('button', { name: /^edit$/i });
    await user.click(editButtons[0]);
    const nameField = screen.getByLabelText(/event name/i);
    await user.clear(nameField);
    await user.type(nameField, 'Edited Concert');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText('Edited Concert')).toBeInTheDocument();

    // Delete event with confirmation
    const deleteButtons = screen.getAllByRole('button', { name: /^delete$/i });
    await user.click(deleteButtons[0]);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(eventsApi.deleteEvent).toHaveBeenCalledWith('evt-1');
    });
    expect(screen.queryByText('Edited Concert')).not.toBeInTheDocument();
  });
});
