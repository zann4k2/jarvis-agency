import { getSessionUser, logActivity } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assertSameOrigin, error, json } from "@/lib/http";
import { newId } from "@/lib/ids";
import { cleanLabel, isChain, isWalletAddress, looksLikeSecret } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);
  const wallets = await sql(
    "select id, chain, address, label, created_at from wallets where workspace_id = $1 order by created_at asc",
    [user.workspaceId],
  );
  return json({ wallets });
}

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);

  let body: { chain?: string; address?: string; label?: string; privateKey?: string; seed?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return error("Invalid request.", 400);
  }

  if (body.privateKey || body.seed) {
    return error("Private keys and seed phrases are never accepted.", 400);
  }

  const chain = (body.chain ?? "").trim().toLowerCase();
  const address = (body.address ?? "").trim();
  const label = cleanLabel(body.label ?? "", 40) || "Public wallet";

  if (looksLikeSecret(address) || looksLikeSecret(label)) {
    return error("Private keys and seed phrases are never accepted.", 400);
  }
  if (!isChain(chain)) return error("Chain must be solana, evm, or btc.", 400);
  if (!isWalletAddress(chain, address)) {
    return error("Enter a public wallet address for the selected chain.", 400);
  }

  const count = await sql<{ n: number }>(
    "select count(*)::int as n from wallets where workspace_id = $1",
    [user.workspaceId],
  );
  if (Number(count[0]?.n ?? 0) >= 25) return error("Wallet limit reached.", 400);

  try {
    const id = newId();
    await sql(
      "insert into wallets (id, workspace_id, chain, address, label) values ($1, $2, $3, $4, $5)",
      [id, user.workspaceId, chain, address, label],
    );
    await logActivity(user.workspaceId, "wallet", "Tracked public " + chain + " wallet " + label);
    return json({ wallet: { id, chain, address, label } }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("unique") || message.includes("duplicate")) {
      return error("That public address is already tracked.", 409);
    }
    return error("Could not save the wallet.", 500);
  }
}

export async function DELETE(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return error("Sign in required.", 401);
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  if (!id) return error("Wallet id required.", 400);

  const rows = await sql<{ id: string; label: string }>(
    "delete from wallets where id = $1 and workspace_id = $2 returning id, label",
    [id, user.workspaceId],
  );
  if (!rows[0]) return error("Wallet not found.", 404);
  await logActivity(user.workspaceId, "wallet", "Removed public wallet " + rows[0].label);
  return json({ ok: true });
}
