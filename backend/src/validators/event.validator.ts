import { BadRequestError } from '../errors/app-error';
import {
  CreateEventData,
  EventSearchFilters,
  UpdateEventData,
} from '../repositories/event.repository';

export interface CreateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface SearchEventQuery {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const parseRequiredString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestError(`${field} is required`);
  }
  return value.trim();
};

const parseOptionalString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const parseDateTime = (value: unknown, field: string): Date => {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new BadRequestError(`${field} must be a valid date`);
  }
  const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestError(`${field} must be a valid date`);
  }
  return parsed;
};

const parseEndDate = (value: unknown): Date => {
  const parsed = parseDateTime(value, 'endDate');
  if (typeof value === 'string' && DATE_ONLY_PATTERN.test(value.trim())) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
};

const parseNonNegativePrice = (value: unknown, field: string): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new BadRequestError(`${field} must be a non-negative number`);
  }
  return value;
};

const parseNonNegativeQueryNumber = (value: string, field: string): number => {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new BadRequestError(`${field} must be a non-negative number`);
  }
  return num;
};

const parseNonNegativeInteger = (value: unknown, field: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new BadRequestError(`${field} must be a non-negative integer`);
  }
  return value;
};

const fieldParsers: {
  [K in keyof CreateEventData]: (value: unknown) => CreateEventData[K];
} = {
  eventCode: (v) => parseRequiredString(v, 'eventCode'),
  name: (v) => parseRequiredString(v, 'name'),
  venue: (v) => parseRequiredString(v, 'venue'),
  category: (v) => parseRequiredString(v, 'category'),
  dateTime: (v) => parseDateTime(v, 'dateTime'),
  ticketPrice: (v) => parseNonNegativePrice(v, 'ticketPrice'),
  seatsAvailable: (v) => parseNonNegativeInteger(v, 'seatsAvailable'),
};

/** Validates and normalizes payload for creating an event. */
export const parseCreateEventInput = (input: CreateEventInput): CreateEventData => ({
  eventCode: fieldParsers.eventCode(input.eventCode),
  name: fieldParsers.name(input.name),
  venue: fieldParsers.venue(input.venue),
  category: fieldParsers.category(input.category),
  dateTime: fieldParsers.dateTime(input.dateTime),
  ticketPrice: fieldParsers.ticketPrice(input.ticketPrice),
  seatsAvailable: fieldParsers.seatsAvailable(input.seatsAvailable),
});

/** Validates and normalizes partial payload for updating an event. */
export const parseUpdateEventInput = (input: UpdateEventInput): UpdateEventData => {
  const updateData: UpdateEventData = {};

  (Object.keys(fieldParsers) as Array<keyof CreateEventData>).forEach((field) => {
    const rawValue = input[field];
    if (rawValue !== undefined) {
      (updateData as Record<string, unknown>)[field] = fieldParsers[field](rawValue);
    }
  });

  if (Object.keys(updateData).length === 0) {
    throw new BadRequestError('At least one updatable field must be provided');
  }

  return updateData;
};

/** Validates and normalizes query parameters for searching events. */
export const parseEventSearchQuery = (query: SearchEventQuery): EventSearchFilters => {
  const filters: EventSearchFilters = {};

  const name = parseOptionalString(query.name);
  if (name) filters.name = name;

  const venue = parseOptionalString(query.venue);
  if (venue) filters.venue = venue;

  const category = parseOptionalString(query.category);
  if (category) filters.category = category;

  const startDateRaw = parseOptionalString(query.startDate);
  if (startDateRaw) {
    filters.startDate = parseDateTime(startDateRaw, 'startDate');
  }

  const endDateRaw = parseOptionalString(query.endDate);
  if (endDateRaw) {
    filters.endDate = parseEndDate(endDateRaw);
  }

  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    throw new BadRequestError('startDate cannot be after endDate');
  }

  const minPriceRaw = parseOptionalString(query.minPrice);
  if (minPriceRaw !== undefined) {
    filters.minPrice = parseNonNegativeQueryNumber(minPriceRaw, 'minPrice');
  }

  const maxPriceRaw = parseOptionalString(query.maxPrice);
  if (maxPriceRaw !== undefined) {
    filters.maxPrice = parseNonNegativeQueryNumber(maxPriceRaw, 'maxPrice');
  }

  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    throw new BadRequestError('minPrice cannot exceed maxPrice');
  }

  return filters;
};
