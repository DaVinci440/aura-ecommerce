import React from 'react';
import { OperationsConsole } from './OperationsConsole';

// The System Administrator's dashboard: full operational console (inventory,
// uploader, analytics, orders) plus system-admin-only tools (pending account
// approvals, account provisioning, full activity log, specs & wireframe hub,
// system health monitoring). See OperationsConsole for the shared UI, and
// OwnerDashboard for the owner's (manager's) narrower equivalent.
export const AdminDashboard: React.FC = () => <OperationsConsole audience="admin" />;
