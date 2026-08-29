export async function onRequest(context) {
  try {
    const incoming = context.request;
    const headers = new Headers(incoming.headers);
    headers.set("accept", "application/json");
    const init = {
      method: incoming.method,
      headers,
      redirect: "manual",
    };
    if (incoming.method !== "GET" && incoming.method !== "HEAD") {
      init.body = await incoming.arrayBuffer();
    }
    const upstream = await fetch("https://studio.genlayer.com/api", init);
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: upstream.headers,
    });
  } catch {
    return Response.json(
      { error: "Studionet is temporarily unavailable. Please try again." },
      { status: 502 },
    );
  }
}
