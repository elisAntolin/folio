import { api } from "./api";

type Category = { id: string; name: string };
let categories: Category[] = [];
const listeners = new Set<() => void>();

export function getCategories() {
  return categories.map(({ name }) => name);
}

export function getCategoryId(name: string) {
  return categories.find((category) => category.name === name)?.id ?? null;
}

export function getCategoryName(id: string | null) {
  return categories.find((category) => category.id === id)?.name ?? "";
}

export function subscribeToCategories(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function loadCategories() {
  categories = await api<Category[]>("/categories");
  listeners.forEach((listener) => listener());
}

export async function addCategory(name: string) {
  await api("/categories/register", "POST", { name });
  await loadCategories();
}
