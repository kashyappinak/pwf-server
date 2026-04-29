# API List

## App

<!-- - GET /api/ - Health check endpoint -->

## Auth

<!-- - POST /api/auth/login - User authentication and login -->
<!-- - GET /api/auth/me - Get current user info with roles and permissions -->

## Roles

<!-- - GET /api/roles - Get all roles with tenant filtering -->

<!-- - GET /api/roles/system - Get all system roles for super admin -->

<!-- - GET /api/roles/system/:id - Get a system role by ID -->

<!-- - GET /api/roles/system/:id/permissions - Get default permissions for a system role -->

<!-- - PUT /api/roles/system/:id/permissions - Set default permissions for a system role -->
<!-- - GET /api/roles/tenant/:tenantId - Get roles by tenant ID -->

- GET /api/roles/default/:roleName/permissions - Get default permissions for a role
- PUT /api/roles/default/:roleName/permissions - Set default permissions for a role
    <!-- - POST /api/roles - Create new custom role for a tenant -->
    <!-- - GET /api/roles/:id - Get single role by ID -->
      <!-- - PATCH /api/roles/:id - Update role name and description -->
    <!-- - DELETE /api/roles/:id - Delete a role -->
  <!-- - GET /api/roles/:roleId/permissions - Get role permissions including tenant-specific and default -->
- GET /api/roles/:roleId/permissions/available - Get available permissions for a role
<!-- - PUT /api/roles/:roleId/permissions - Assign permissions to a role -->

## Users

<!-- - GET /api/users - Get all users with tenant filtering -->

- GET /api/users/me - Get current user profile
  <!-- - GET /api/users/:id - Get user by ID -->
  <!-- - POST /api/users - Create new user -->
    <!-- - PATCH /api/users/:id - Update user -->
  <!-- - DELETE /api/users/:id - Delete user -->

## Permissions

<!-- - GET /api/permissions/all - Get all available permissions -->

<!-- - GET /api/permissions/me - Get current user's permissions -->

<!-- - GET /api/permissions/user/:userId - Get permissions for a specific user -->

<!-- - POST /api/permissions/check - Batch check multiple permissions -->

## Tenants

<!-- - GET /api/tenants - Get all tenants -->

<!-- - GET /api/tenants/:id - Get tenant by ID -->

<!-- - POST /api/tenants - Create new tenant -->

<!-- - PATCH /api/tenants/:id - Update tenant -->

<!-- - DELETE /api/tenants/:id - Delete tenant -->

## Leaves

<!-- - GET /api/leaves/balances - Get all leave balances with tenant filtering -->

<!-- - GET /api/leaves/balances/:id - Get leave balance by ID -->

<!-- - POST /api/leaves/balances - Create leave balance -->

<!-- - PATCH /api/leaves/balances/:id - Update leave balance -->

<!-- - DELETE /api/leaves/balances/:id - Delete leave balance -->

<!-- - GET /api/leaves/balances/user/:userId/current - Get current available balance for user -->

<!-- - GET /api/leaves - Get all leaves with tenant filtering -->

<!-- - GET /api/leaves/:id - Get leave by ID -->

<!-- - POST /api/leaves - Create leave application -->

<!-- - PATCH /api/leaves/:id/status - Update leave status (approve/reject) -->

## Holidays

<!-- - GET /api/holidays - Get all holidays for tenant -->

<!-- - GET /api/holidays/:id - Get holiday by ID -->

<!-- - POST /api/holidays - Create new holiday -->

<!-- - PATCH /api/holidays/:id - Update holiday -->

<!-- - DELETE /api/holidays/:id - Delete holiday -->
