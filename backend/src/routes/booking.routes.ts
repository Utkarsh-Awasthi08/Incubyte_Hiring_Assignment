import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth.middleware';
import { BookingRepository } from '../repositories/booking.repository';
import { BookingService } from '../services/booking.service';

export const createBookingRouter = (): Router => {
  const router = Router();
  const bookingRepository = new BookingRepository();
  const bookingService = new BookingService(bookingRepository);
  const bookingController = new BookingController(bookingService);

  router.use(authenticate);

  router.get('/me', bookingController.getMyBookings);
  router.post('/:id/cancel', bookingController.cancelBooking);

  return router;
};
