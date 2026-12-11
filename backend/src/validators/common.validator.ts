import { BadRequestError } from '../errors/app-error';

/** Validates that a value is a whole integer >= 1. */
export const parsePositiveInteger = (value: unknown, field: string): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new BadRequestError(`${field} must be a whole number of at least 1`);
  }
  return value;
};
