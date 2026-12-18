import { clubSiteStatusHandler } from '../src/server/clubSiteStatus.js';

export const GET = (request: Request) => clubSiteStatusHandler(request);
