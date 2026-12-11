import { EventItem, EventSearchParams } from '../types';
import { apiClient } from './client';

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
};
