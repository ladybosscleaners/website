"use client";

import { useEffect } from "react";

export default function AdminHome() {
  useEffect(() => {
    window.location.replace("/admin/login/");
  }, []);
  return <p role="status">Opening the admin portal...</p>;
}
