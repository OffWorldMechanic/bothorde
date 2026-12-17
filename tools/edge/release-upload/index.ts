// Retired Dec 17, 2026: temporary BotHorde release uploader, disabled after the Generation 3 (v2.0) release. Accepts nothing.
Deno.serve(() => new Response(JSON.stringify({ error: "gone" }), { status: 410, headers: { "Content-Type": "application/json" } }));
