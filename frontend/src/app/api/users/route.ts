import { NextRequest, NextResponse } from "next/server";
import { backendRequest } from "@/lib/backend-api";

type BackendUser = {
  id: string;
  email: string;
  full_name?: string | null;
  created_at?: string | null;
  is_superuser: boolean;
};

function mapUser(user: BackendUser) {
  return {
    id: user.id,
    name: user.full_name || user.email.split("@")[0],
    email: user.email,
    registeredAt: user.created_at || null,
    isAdmin: user.is_superuser,
    isProtected: false,
  };
}

export async function GET(req: NextRequest) {
  const response = await backendRequest(req, "/users/?skip=0&limit=100");
  if (!response.ok) return response;

  try {
    const users = await response.json() as BackendUser[];
    return NextResponse.json(users.map(mapUser));
  } catch {
    return NextResponse.json({ detail: "The account service returned invalid data." }, { status: 502 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body: unknown = await req.json();
    if (typeof body !== "object" || body === null || !("id" in body) || typeof body.id !== "string") {
      return NextResponse.json({ detail: "A valid user ID is required." }, { status: 400 });
    }

    if ("isAdmin" in body && typeof body.isAdmin === "boolean" && !("password" in body)) {
      return backendRequest(req, `/users/${encodeURIComponent(body.id)}`, {
        is_superuser: body.isAdmin,
      });
    }

    if (
      "password" in body
      && typeof body.password === "string"
      && body.password.length >= 8
      && body.password.length <= 128
      && !("isAdmin" in body)
    ) {
      return backendRequest(req, `/users/${encodeURIComponent(body.id)}`, {
        password: body.password,
      });
    }

    return NextResponse.json(
      { detail: "Provide either a valid admin status or a password of 8 to 128 characters." },
      { status: 400 },
    );
  } catch {
    return NextResponse.json({ detail: "The user update request is invalid." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ detail: "User ID is required." }, { status: 400 });
  return backendRequest(req, `/users/${encodeURIComponent(id)}`);
}