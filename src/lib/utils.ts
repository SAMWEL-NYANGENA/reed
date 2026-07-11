import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatKsh(amount: number): string {
  return `Ksh ${amount.toLocaleString("en-KE")}`;
}
