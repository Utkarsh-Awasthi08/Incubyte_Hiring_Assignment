import { Request, Response } from 'express';
import { AuthService, AuthServiceError } from '../services/auth.service';

/** HTTP controller handling authentication requests. */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await this.authService.register(req.body ?? {});
      res.status(201).json(result);
    } catch (error) {
      if (error instanceof AuthServiceError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  login = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await this.authService.login(req.body ?? {});
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof AuthServiceError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}
