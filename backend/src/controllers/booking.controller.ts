import { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/app-error';
import { BookingService } from '../services/booking.service';

/** HTTP controller handling ticket booking and cancellation endpoints. */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  bookTickets = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const eventId = String(req.params.id);
    const booking = await this.bookingService.bookTickets(userId, eventId, req.body ?? {});
    res.status(201).json({ booking });
  };

  getMyBookings = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const bookings = await this.bookingService.getMyBookings(userId);
    res.status(200).json({ bookings });
  };

  cancelBooking = async (req: Request, res: Response): Promise<void> => {
    const userId = this.requireUserId(req);
    const bookingId = String(req.params.id);
    const booking = await this.bookingService.cancelBooking(userId, bookingId);
    res.status(200).json({ booking });
  };

  private requireUserId(req: Request): string {
    if (!req.user?.userId) {
      throw new UnauthorizedError('Authentication required');
    }
    return req.user.userId;
  }
}
