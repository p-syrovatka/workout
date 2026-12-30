import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const isToday = (date: string) => date === new Date().toDateString()

/** "Day 1: Back + biceps" → ["Day 1", "Back + biceps"] */
export function splitName(name: string): [label: string, title: string] {
  const [, label, title] = name.match(/^([^:]{1,20}):\s*(.+)$/) ?? []
  return title ? [label, title] : ['', name]
}
