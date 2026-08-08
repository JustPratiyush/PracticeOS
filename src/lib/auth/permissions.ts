import { Role } from "@prisma/client";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
};

export function isManagerPlus(role: Role): boolean {
  return role === Role.PARTNER || role === Role.MANAGER;
}

export function canViewAllClients(role: Role): boolean {
  return isManagerPlus(role);
}

export function canManageClients(role: Role): boolean {
  return isManagerPlus(role);
}

export function canCreateJobs(role: Role): boolean {
  return isManagerPlus(role);
}

export function canAssignJobs(role: Role): boolean {
  return isManagerPlus(role);
}

export function canPublishKnowledge(role: Role): boolean {
  return isManagerPlus(role);
}

export function canChangeAnyJobStatus(role: Role): boolean {
  return isManagerPlus(role);
}
