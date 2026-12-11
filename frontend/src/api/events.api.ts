import { EventItem, EventSearchParams } from '../types';
import { apiClient } from './client';

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export const eventsApi = {
  async getUpcoming(): Promise<EventItem[]> {
    const response = await apiClient.get<{ events: EventItem[] }>('/events');
    return response.data.events;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const cleanParams: Record<string, string> = {};
    (Object.entries(params) as Array<[keyof EventSearchParams, string | undefined]>).forEach(
      ([key, value]) => {
        if (value && value.trim().length > 0) {
          cleanParams[key] = value.trim();
        }
      }
    );

    const response = await apiClient.get<{ events: EventItem[] }>('/events/search', {
      params: cleanParams,
    });
    return response.data.events;
  },

  async createEvent(payload: EventMutationPayload): Promise<EventItem> {
    const response = await apiClient.post<{ event: EventItem }>('/events', payload);
    return response.data.event;
  },

  async updateEvent(id: string, payload: Partial<EventMutationPayload>): Promise<EventItem> {
    const response = await apiClient.put<{ event: EventItem }>(`/events/${id}`, payload);
    return response.data.event;
  },

  async deleteEvent(id: string): Promise<void> {
    await apiClient.delete(`/events/${id}`);
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const response = await apiClient.post<{ event: EventItem }>(`/events/${id}/add-seats`, {
      seats,
    });
    return response.data.event;
  },
};
