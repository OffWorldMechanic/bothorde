// Retired Dec 17, 2026: temporary BotHorde release uploader, disabled after the flagship v2.1 release. Accepts nothing.
Deno.serve(() => new Response(JSON.stringify({ error: "gone" }), { status: 410, headers: { "Content-Type": "application/json" } }));
