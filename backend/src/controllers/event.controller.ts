import { Request, Response } from 'express';
import { EventService } from '../services/event.service';

/** HTTP controller handling Event CRUD and search endpoints. */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.createEvent(req.body ?? {});
    res.status(201).json({ event });
  };

  listUpcoming = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.getUpcomingEvents();
    res.status(200).json({ events });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.searchEvents(req.query);
    res.status(200).json({ events });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    const event = await this.eventService.updateEvent(id, req.body ?? {});
    res.status(200).json({ event });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    await this.eventService.deleteEvent(id);
    res.status(200).json({ message: 'Event deleted successfully' });
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const id = String(req.params.id);
    const event = await this.eventService.addSeats(id, req.body?.seats);
    res.status(200).json({ event });
  };
}
