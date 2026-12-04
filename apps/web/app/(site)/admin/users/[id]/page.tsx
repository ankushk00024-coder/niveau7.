"use client";

import { useParams } from "next/navigation";
import { RequirePerm } from "@/components/admin/control/context";
import { UserProfile } from "@/components/admin/control/UserProfile";

export default function AdminUserPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequirePerm perm="users.view">
      <UserProfile id={id} />
    </RequirePerm>
  );
}
