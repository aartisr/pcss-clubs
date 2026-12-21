import { registryHandler } from '../src/server/registryApi.js';
export const GET = (request: Request) => registryHandler(request);
export const POST = (request: Request) => registryHandler(request);
