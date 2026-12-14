// Adds req.userId (set by requireAuth) to Express's Request type.
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export {};
