import { NextResponse } from "next/server";
import { prisma } from "./prisma";

// Tryb przerwy: gdy włączony w panelu, publiczne API (rezerwacje, kontakt,
// newsletter, bony, płatności za bon itp.) odpowiada 503 — nic poza komunikatem
// na stronie nie ma prawa działać.
export async function isSiteClosed(): Promise<boolean> {
  try {
    const s = await prisma.siteSettings.findUnique({ where: { id: "main" }, select: { closedMode: true } });
    return !!s?.closedMode;
  } catch {
    return false; // błąd bazy nie powinien sam z siebie zamykać strony
  }
}

// Użycie na początku publicznego handlera: `const c = await closedGuard(); if (c) return c;`
export async function closedGuard(): Promise<NextResponse | null> {
  if (await isSiteClosed()) {
    return NextResponse.json(
      { error: "Strona jest chwilowo zamknięta (przerwa). Wracamy wkrótce." },
      { status: 503, headers: { "Retry-After": "86400" } }
    );
  }
  return null;
}
