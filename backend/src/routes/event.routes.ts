import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';
import { BookingRepository } from '../repositories/booking.repository';
import { EventRepository } from '../repositories/event.repository';
import { BookingService } from '../services/booking.service';
import { EventService } from '../services/event.service';

export const createEventRouter = (): Router => {
  const router = Router();
  const eventRepository = new EventRepository();
  const eventService = new EventService(eventRepository);
  const eventController = new EventController(eventService);

  const bookingRepository = new BookingRepository();
  const bookingService = new BookingService(bookingRepository);
  const bookingController = new BookingController(bookingService);

  router.use(authenticate);

  router.get('/', eventController.listUpcoming);
  router.get('/search', eventController.search);
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.remove);
  router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
  router.post('/:id/book', bookingController.bookTickets);

  return router;
};
