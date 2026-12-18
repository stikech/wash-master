export type StaffRole = "super_admin" | "admin" | "driver" | "washer" | "packer";

export const ROLE_RANK: Record<StaffRole, number> = {
  super_admin: 100,
  admin: 50,
  driver: 10,
  washer: 10,
  packer: 10,
};

export function canManageEnterprise({
  isSuperAdmin,
  callerEnterpriseId,
  targetEnterpriseId,
}: {
  isSuperAdmin: boolean;
  callerEnterpriseId: string | null;
  targetEnterpriseId: string | null;
}) {
  if (isSuperAdmin) return true;
  return Boolean(callerEnterpriseId && targetEnterpriseId && callerEnterpriseId === targetEnterpriseId);
}

export function canAssignRole({
  callerRole,
  targetRole,
}: {
  callerRole: StaffRole | null | undefined;
  targetRole: StaffRole;
}): boolean {
  if (callerRole === "super_admin") return true;
  if (callerRole === "admin") return targetRole !== "super_admin";
  return false;
}

export function assignableRolesFor(callerRole: StaffRole | null | undefined): StaffRole[] {
  if (callerRole === "super_admin") {
    return ["driver", "washer", "packer", "admin", "super_admin"];
  }
  if (callerRole === "admin") {
    return ["driver", "washer", "packer", "admin"];
  }
  return [];
}

export function canDeleteStaffMember({
  callerRole,
  callerUserId,
  callerEnterpriseId,
  targetRole,
  targetUserId,
  targetEnterpriseId,
}: {
  callerRole: StaffRole | null | undefined;
  callerUserId: string | null | undefined;
  callerEnterpriseId: string | null;
  targetRole: StaffRole | null | undefined;
  targetUserId: string;
  targetEnterpriseId: string | null;
}): boolean {
  if (!callerRole) return false;
  if (callerUserId && callerUserId === targetUserId) return false;

  if (callerRole === "super_admin") {
    return true;
  }

  if (callerRole === "admin") {
    if (targetRole === "super_admin") return false;
    return canManageEnterprise({
      isSuperAdmin: false,
      callerEnterpriseId,
      targetEnterpriseId,
    });
  }

  return false;
}
