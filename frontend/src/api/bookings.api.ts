import { BookingItem } from '../types';
import { apiClient } from './client';

export const bookingsApi = {
  async bookTickets(eventId: string, tickets: number): Promise<BookingItem> {
    const response = await apiClient.post<{ booking: BookingItem }>(`/events/${eventId}/book`, {
      tickets,
    });
    return response.data.booking;
  },

  async getMyBookings(): Promise<BookingItem[]> {
    const response = await apiClient.get<{ bookings: BookingItem[] }>('/bookings/me');
    return response.data.bookings;
  },

  async cancelBooking(bookingId: string): Promise<BookingItem> {
    const response = await apiClient.post<{ booking: BookingItem }>(
      `/bookings/${bookingId}/cancel`
    );
    return response.data.booking;
  },
};
