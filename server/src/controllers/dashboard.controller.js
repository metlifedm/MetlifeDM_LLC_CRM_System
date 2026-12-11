import { getDashboardSummary } from '../services/dashboard.service.js';
import { asyncHandler } from '../utils/async-handler.js';

export const getDashboardController = asyncHandler(async (request, response) => {
  const dashboard = await getDashboardSummary(request.user);
  response.status(200).json({ success: true, data: { dashboard } });
});
