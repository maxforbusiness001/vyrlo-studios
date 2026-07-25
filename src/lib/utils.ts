import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIndianPrice(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const num = typeof value === "number" ? value : Number(value.replace(/[^0-9.]/g, ""));
  if (Number.isNaN(num)) return String(value);
  return num.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}
