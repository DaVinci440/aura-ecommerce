import express, { Request } from 'express';
import { AuthenticatedRequest, requireAuth } from '../auth/auth';
import { connectAuthDatabase, getSupabaseClient, type UserRole } from '../supabase';

type ActivityRole = Exclude<UserRole, 'pending'>;

export const activityRouter = express.Router();

activityRouter.get('/', requireAuth, async (req: Request, res) => {
  try {
    await connectAuthDatabase();
    const actor = (req as AuthenticatedRequest).user;
    if (!actor || !['admin', 'owner'].includes(actor.role)) {
      return res.status(403).json({ error: 'Only the system administrator or owner can view activity logs' });
    }
    const allowedRoles: ActivityRole[] = actor.role === 'owner'
      ? ['sales']
      : ['owner', 'admin', 'sales', 'customer'];
    const requestedRole = req.query.role;
    const roleFilter: ActivityRole[] = typeof requestedRole === 'string' && allowedRoles.includes(requestedRole as ActivityRole)
      ? [requestedRole as ActivityRole]
      : allowedRoles;
    const { data, error } = await getSupabaseClient().from('activities')
      .select('id,user,role,action,timestamp')
      .in('role', roleFilter)
      .order('timestamp', { ascending: false })
      .limit(200);
    if (error) throw error;
    return res.json(data);
  } catch (error) {
    console.error('Activity database error:', error);
    return res.status(503).json({ error: 'Activity database is unavailable' });
  }
});
