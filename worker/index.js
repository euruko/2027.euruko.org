const TURNSTILE_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
    }

    const origin = request.headers.get("Origin");
    const allowedOrigins = env.ALLOWED_ORIGINS.split(",").map((value) => value.trim());
    if (!allowedOrigins.includes(origin)) {
      return new Response("Forbidden", { status: 403 });
    }

    if (new URL(request.url).pathname === "/sponsorship") {
      const error = await requestSponsorship(request, env);
      const status = { invalid: 422, verification: 403, delivery: 502 }[error] || 200;
      return Response.json({ sent: !error, error }, { status, headers: { "Access-Control-Allow-Origin": origin } });
    }

    const outcome = await subscribe(request, env);
    return Response.redirect(`${origin}/interested/${outcome}/`, 303);
  },
};

export const mailer = {
  async send(env, message) {
    const { WorkerMailer } = await import("worker-mailer");
    await WorkerMailer.send(
      {
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT),
        startTls: true,
        credentials: { username: env.SMTP_USERNAME, password: env.SMTP_PASSWORD },
        authType: "plain",
      },
      message,
    );
  },
};

const oneLine = (value, max) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);

async function requestSponsorship(request, env) {
  const form = await request.formData();
  const company = oneLine(form.get("company"), 200);
  const email = oneLine(form.get("email"), 254);
  const choice = String(form.get("choice") || "").trim().slice(0, 5000);
  const comments = String(form.get("comments") || "").trim().slice(0, 2000);

  if (form.get("website")) return null;
  if (!company || !(choice || comments) || !EMAIL_PATTERN.test(email)) return "invalid";
  if (!(await humanVerified(form.get("cf-turnstile-response"), request, env))) return "verification";

  try {
    await mailer.send(env, {
      from: { name: "Euruko 2027 website", email: env.SMTP_FROM },
      to: env.SPONSORS_EMAIL,
      reply: { name: company, email },
      subject: `Sponsorship request: ${company}`,
      text: [`Company: ${company}`, `Email: ${email}`, choice, comments && `Comments:\n${comments}`].filter(Boolean).join("\n\n") + "\n",
    });
    return null;
  } catch (error) {
    console.error("Sponsorship email failed", error);
    return "delivery";
  }
}

async function subscribe(request, env) {
  const form = await request.formData();
  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim();

  if (form.get("website")) return "thanks";
  if (email.length > 254 || name.length > 200 || !EMAIL_PATTERN.test(email)) return "error";
  if (!(await humanVerified(form.get("cf-turnstile-response"), request, env))) return "error";

  const response = await fetch(
    `https://api.tito.io/v3/${env.TITO_ACCOUNT}/${env.TITO_EVENT}/interested_users`,
    {
      method: "POST",
      headers: {
        Authorization: `Token token=${env.TITO_API_TOKEN}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ interested_user: { email, name: name || undefined } }),
    },
  );

  // Tito answers 422 when the address is already on the list, which is a success for the visitor.
  return response.ok || response.status === 422 ? "thanks" : "error";
}

async function humanVerified(token, request, env) {
  if (!token) return false;

  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: String(token),
    remoteip: request.headers.get("CF-Connecting-IP") || "",
  });
  const response = await fetch(TURNSTILE_URL, { method: "POST", body });
  const result = await response.json();
  return result.success === true;
}
