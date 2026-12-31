// Serves the page and answers POST /api/ask.
import { ask, AskBudget } from './ask.js';
export { AskBudget };

export default {
  fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/api/ask') return ask(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
};
