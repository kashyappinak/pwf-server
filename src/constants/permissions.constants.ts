import { RESOURCES } from './resources.constants';
import { ACTIONS } from './actions.constants';

// Re-export for backward compatibility
export { RESOURCES, ACTIONS };

export const STANDARD_PERMISSIONS = [
  // Leave permissions
  {
    name: 'Create Leave',
    resource: RESOURCES.LEAVE,
    action: ACTIONS.CREATE,
    description: 'Can create leave applications',
  },
  {
    name: 'Read Leave',
    resource: RESOURCES.LEAVE,
    action: ACTIONS.READ,
    description: 'Can view leave applications',
  },
  {
    name: 'Update Leave',
    resource: RESOURCES.LEAVE,
    action: ACTIONS.UPDATE,
    description: 'Can update leave applications',
  },
  {
    name: 'Delete Leave',
    resource: RESOURCES.LEAVE,
    action: ACTIONS.DELETE,
    description: 'Can delete leave applications',
  },
  {
    name: 'Approve Leave',
    resource: RESOURCES.LEAVE,
    action: ACTIONS.APPROVE,
    description: 'Can approve leave applications',
  },
  {
    name: 'Reject Leave',
    resource: RESOURCES.LEAVE,
    action: ACTIONS.REJECT,
    description: 'Can reject leave applications',
  },
  // Leave Balance permissions
  {
    name: 'Create Leave Balance',
    resource: RESOURCES.LEAVE_BALANCE,
    action: ACTIONS.CREATE,
    description: 'Can create leave balances',
  },
  {
    name: 'Read Leave Balance',
    resource: RESOURCES.LEAVE_BALANCE,
    action: ACTIONS.READ,
    description: 'Can view leave balances',
  },
  {
    name: 'Update Leave Balance',
    resource: RESOURCES.LEAVE_BALANCE,
    action: ACTIONS.UPDATE,
    description: 'Can update leave balances',
  },
  {
    name: 'Delete Leave Balance',
    resource: RESOURCES.LEAVE_BALANCE,
    action: ACTIONS.DELETE,
    description: 'Can delete leave balances',
  },
  // Holiday permissions
  {
    name: 'Create Holiday',
    resource: RESOURCES.HOLIDAY,
    action: ACTIONS.CREATE,
    description: 'Can create holidays',
  },
  {
    name: 'Read Holiday',
    resource: RESOURCES.HOLIDAY,
    action: ACTIONS.READ,
    description: 'Can view holidays',
  },
  {
    name: 'Update Holiday',
    resource: RESOURCES.HOLIDAY,
    action: ACTIONS.UPDATE,
    description: 'Can update holidays',
  },
  {
    name: 'Delete Holiday',
    resource: RESOURCES.HOLIDAY,
    action: ACTIONS.DELETE,
    description: 'Can delete holidays',
  },
  // User permissions
  {
    name: 'Create User',
    resource: RESOURCES.USER,
    action: ACTIONS.CREATE,
    description: 'Can create users',
  },
  {
    name: 'Read User',
    resource: RESOURCES.USER,
    action: ACTIONS.READ,
    description: 'Can view users',
  },
  {
    name: 'Update User',
    resource: RESOURCES.USER,
    action: ACTIONS.UPDATE,
    description: 'Can update users',
  },
  {
    name: 'Delete User',
    resource: RESOURCES.USER,
    action: ACTIONS.DELETE,
    description: 'Can delete users',
  },
  // Role permissions
  {
    name: 'Create Role',
    resource: RESOURCES.ROLE,
    action: ACTIONS.CREATE,
    description: 'Can create roles',
  },
  {
    name: 'Read Role',
    resource: RESOURCES.ROLE,
    action: ACTIONS.READ,
    description: 'Can view roles',
  },
  {
    name: 'Update Role',
    resource: RESOURCES.ROLE,
    action: ACTIONS.UPDATE,
    description: 'Can update roles',
  },
  {
    name: 'Delete Role',
    resource: RESOURCES.ROLE,
    action: ACTIONS.DELETE,
    description: 'Can delete roles',
  },
  // Tenant permissions
  {
    name: 'Read Tenant',
    resource: RESOURCES.TENANT,
    action: ACTIONS.READ,
    description: 'Can view tenant name',
  },
  // Team permissions
  {
    name: 'Create Team',
    resource: RESOURCES.TEAM,
    action: ACTIONS.CREATE,
    description: 'Can create teams',
  },
  {
    name: 'Read Team',
    resource: RESOURCES.TEAM,
    action: ACTIONS.READ,
    description: 'Can view teams',
  },
  {
    name: 'Update Team',
    resource: RESOURCES.TEAM,
    action: ACTIONS.UPDATE,
    description: 'Can update teams',
  },
  {
    name: 'Delete Team',
    resource: RESOURCES.TEAM,
    action: ACTIONS.DELETE,
    description: 'Can delete teams',
  },
  // Team Member permissions
  {
    name: 'Create Team Member',
    resource: RESOURCES.TEAM_MEMBER,
    action: ACTIONS.CREATE,
    description: 'Can create team members',
  },
  {
    name: 'Read Team Member',
    resource: RESOURCES.TEAM_MEMBER,
    action: ACTIONS.READ,
    description: 'Can view team members',
  },
  {
    name: 'Update Team Member',
    resource: RESOURCES.TEAM_MEMBER,
    action: ACTIONS.UPDATE,
    description: 'Can update team members',
  },
  {
    name: 'Delete Team Member',
    resource: RESOURCES.TEAM_MEMBER,
    action: ACTIONS.DELETE,
    description: 'Can delete team members',
  },
  // Policy permissions
  {
    name: 'Create Policy',
    resource: RESOURCES.POLICY,
    action: ACTIONS.CREATE,
    description: 'Can create policy documents',
  },
  {
    name: 'Read Policy',
    resource: RESOURCES.POLICY,
    action: ACTIONS.READ,
    description: 'Can view policy documents',
  },
  {
    name: 'Update Policy',
    resource: RESOURCES.POLICY,
    action: ACTIONS.UPDATE,
    description: 'Can update policy documents',
  },
  {
    name: 'Delete Policy',
    resource: RESOURCES.POLICY,
    action: ACTIONS.DELETE,
    description: 'Can delete policy documents',
  },
] as const;
