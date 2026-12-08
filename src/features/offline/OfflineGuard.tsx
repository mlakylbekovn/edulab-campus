"use client";
import { useEffect } from "react";
import { removeOtherUsers } from "./packages";

/** On every signed-in page: packages of any other account on this device are removed. */
export function OfflineGuard({ userId }: { userId: string }) {
  useEffect(() => {
    removeOtherUsers(userId).catch(() => {});
  }, [userId]);
  return null;
}
