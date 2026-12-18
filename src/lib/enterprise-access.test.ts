import assert from "node:assert/strict";
import {
  assignableRolesFor,
  canAssignRole,
  canDeleteStaffMember,
  canManageEnterprise,
} from "./enterprise-access";

assert.equal(
  canManageEnterprise({ isSuperAdmin: true, callerEnterpriseId: null, targetEnterpriseId: "enterprise-b" }),
  true,
  "super-admin must manage every enterprise",
);
assert.equal(
  canManageEnterprise({ isSuperAdmin: false, callerEnterpriseId: "enterprise-a", targetEnterpriseId: "enterprise-a" }),
  true,
  "owner must manage their own enterprise",
);
assert.equal(
  canManageEnterprise({ isSuperAdmin: false, callerEnterpriseId: "enterprise-a", targetEnterpriseId: "enterprise-b" }),
  false,
  "owner must not manage another enterprise",
);
assert.equal(
  canManageEnterprise({ isSuperAdmin: false, callerEnterpriseId: null, targetEnterpriseId: "enterprise-a" }),
  false,
  "user without an enterprise must not manage enterprise accounts",
);

// Role assignment hierarchy
assert.equal(canAssignRole({ callerRole: "super_admin", targetRole: "super_admin" }), true);
assert.equal(canAssignRole({ callerRole: "super_admin", targetRole: "admin" }), true);
assert.equal(canAssignRole({ callerRole: "admin", targetRole: "super_admin" }), false);
assert.equal(canAssignRole({ callerRole: "admin", targetRole: "admin" }), true);
assert.equal(canAssignRole({ callerRole: "admin", targetRole: "driver" }), true);
assert.equal(canAssignRole({ callerRole: "driver", targetRole: "washer" }), false);
assert.deepEqual(assignableRolesFor("super_admin"), ["driver", "washer", "packer", "admin", "super_admin"]);
assert.deepEqual(assignableRolesFor("admin"), ["driver", "washer", "packer", "admin"]);

// Staff deletion hierarchy
assert.equal(
  canDeleteStaffMember({
    callerRole: "super_admin",
    callerUserId: "u-super",
    callerEnterpriseId: "ent-1",
    targetRole: "admin",
    targetUserId: "u-admin",
    targetEnterpriseId: "ent-2",
  }),
  true,
  "super-admin can delete any owner/admin in any enterprise",
);
assert.equal(
  canDeleteStaffMember({
    callerRole: "super_admin",
    callerUserId: "u-super",
    callerEnterpriseId: "ent-1",
    targetRole: "super_admin",
    targetUserId: "u-super-2",
    targetEnterpriseId: "ent-1",
  }),
  true,
  "super-admin can delete another super-admin",
);
assert.equal(
  canDeleteStaffMember({
    callerRole: "super_admin",
    callerUserId: "u-super",
    callerEnterpriseId: "ent-1",
    targetRole: "super_admin",
    targetUserId: "u-super",
    targetEnterpriseId: "ent-1",
  }),
  false,
  "super-admin cannot delete themselves",
);
assert.equal(
  canDeleteStaffMember({
    callerRole: "admin",
    callerUserId: "u-admin",
    callerEnterpriseId: "ent-1",
    targetRole: "super_admin",
    targetUserId: "u-super",
    targetEnterpriseId: "ent-1",
  }),
  false,
  "owner cannot delete super-admin",
);
assert.equal(
  canDeleteStaffMember({
    callerRole: "admin",
    callerUserId: "u-admin",
    callerEnterpriseId: "ent-1",
    targetRole: "admin",
    targetUserId: "u-admin-2",
    targetEnterpriseId: "ent-1",
  }),
  true,
  "owner can delete another admin in their own enterprise",
);
assert.equal(
  canDeleteStaffMember({
    callerRole: "admin",
    callerUserId: "u-admin",
    callerEnterpriseId: "ent-1",
    targetRole: "driver",
    targetUserId: "u-driver",
    targetEnterpriseId: "ent-1",
  }),
  true,
  "owner can delete staff in their own enterprise",
);
assert.equal(
  canDeleteStaffMember({
    callerRole: "admin",
    callerUserId: "u-admin",
    callerEnterpriseId: "ent-1",
    targetRole: "driver",
    targetUserId: "u-driver-2",
    targetEnterpriseId: "ent-2",
  }),
  false,
  "owner cannot delete staff from another enterprise",
);
assert.equal(
  canDeleteStaffMember({
    callerRole: "driver",
    callerUserId: "u-driver",
    callerEnterpriseId: "ent-1",
    targetRole: "washer",
    targetUserId: "u-washer",
    targetEnterpriseId: "ent-1",
  }),
  false,
  "non-admin staff cannot delete anyone",
);

console.log("Enterprise access & hierarchy rules: all checks passed");
