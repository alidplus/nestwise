export interface Actor {
  userId: string;
  tenantId: string | null;
  role: 'owner' | 'member' | null;
}

export interface HttpRequest {
  headers: { authorization?: string };
  actor?: Actor;
}

export interface SessionView {
  token: string;
}
