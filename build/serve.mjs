import { serve } from './server.mjs'; const port = +process.env.PORT || 8080; await serve('.', port); console.log(`Blackpine is running at http://localhost:${port}`);
