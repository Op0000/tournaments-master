import 'dotenv/config';
import { startDashboard } from '../src/dashboard/server.js';

// Start dashboard without a Discord client (useful for local UI debugging)
const port = process.env.DASHBOARD_PORT || 9016;
startDashboard(null, port);
console.log('Started dashboard-only script');
